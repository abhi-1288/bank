# LEDGER & FINANCIAL TRANSACTION ENGINE

## 1. Purpose (CONFIRMED REQUIREMENT)
This is the most critical domain. BANK APP uses a **double-entry accounting system** with immutable posted journals, idempotent posting, and reconciliation. The ledger is the financial source of truth.

## 2. Non-negotiable rules
- Double-entry: every posted journal entry balances (total debits = total credits) per currency.
- Never directly edit posted ledger entries.
- Never delete posted financial transactions.
- Corrections use reversal entries (and adjusting entries where policy allows, also posted as new journals).
- Use DB transactions for posting.
- Use idempotency keys for money-movement commands.
- Maintain transaction references.
- Maintain available and ledger balances.
- Support holds and liens.
- PostgreSQL `NUMERIC` for money.
- Prevent duplicate payments.
- Immutable, tamper-evident financial audit records.

## 3. Core concepts

| Concept | Description |
|---|---|
| General Ledger (GL) | Chart of accounts for bank's financial reporting |
| Customer Sub-ledger | Account-level entries/balances linked to GL control accounts |
| Journal Entry | Posting header; immutable once POSTED |
| Journal Line | Debit or credit line; amount > 0; dr/cr indicator |
| Ledger Balance | Sum of posted effects |
| Available Balance | Ledger balance minus holds/minimum balance/uncleared rules (product-specific) |
| Hold | Temporary reservation reducing availability |
| Lien | Encumbrance/claim; may block closure/withdrawal per rules |
| Reversal | New journal that negates original posted entry |
| Suspense Account | GL account for unmatched/temporary items pending resolution |

## 4. Data model (summary)
- `gl_accounts(tenant_id, gl_account_id, code, name, type, normal_balance, parent_id, currency, active)`
- `journal_entries(tenant_id, journal_entry_id, entry_no, entry_date, value_date, source_type, source_id, external_ref, idempotency_key, status, narration, posted_by, posted_at, correlation_id)`
- `journal_lines(tenant_id, line_id, journal_entry_id, seq, gl_account_id, account_id nullable, dr_cr, amount numeric(20,4), currency, cost_center_id nullable, narration)`
- `ledger_balances(tenant_id, balance_id, owner_type(GL/ACCOUNT), owner_id, currency, ledger_balance numeric(20,4), available_balance numeric(20,4), hold_balance numeric(20,4), version, updated_at)`
- `account_holds(tenant_id, hold_id, account_id, amount, hold_type, source_type, source_id, status, expires_at, created_at, released_at)`
- `reversal_entries(tenant_id, original_journal_entry_id, reversal_journal_entry_id, reason_code, reason_text, requested_by, approved_by, created_at)`

## 5. Posting lifecycle (PROPOSED DESIGN)

```text
Validate command -> acquire idempotency lock/record -> begin DB tx
  -> validate accounts/status/limits/funds/holds
  -> create journal_entry (POSTED) + balanced journal_lines
  -> update ledger_balances (optimistic lock/version check)
  -> persist audit + outbox event
commit
```

### 5.1 Idempotency
- Required header/field: `Idempotency-Key` (UUID/string) for all money-movement APIs.
- Store `(tenant_id, source_type, idempotency_key, request_hash, response_snapshot, status)`.
- Same key + same payload hash => return original result.
- Same key + different payload hash => 409 conflict.
- Keys retained per policy (minimum reconciliation window).

### 5.2 Concurrency & balance safety
- Balance updates use `SELECT ... FOR UPDATE` on `ledger_balances` row or optimistic version with retry (chosen per account hotness) (`PROPOSED DESIGN`).
- For account numbering and posting, never use in-memory counters.
- DB constraints:
  - `CHECK (amount > 0)` on lines.
  - trigger to reject unbalanced journal on insert/commit.
  - trigger to reject UPDATE/DELETE when status is POSTED.

## 6. Balance rules (PROPOSED DESIGN)

| Product | Ledger balance | Available balance |
|---|---|---|
| Savings/Current | posted credits - debits | ledger - holds - min balance - uncleared (if configured) |
| FD | principal + accrued (per policy) | usually 0 unless premature withdrawal flow |
| Loan | outstanding principal per GL/sub-ledger | N/A as spendable balance; disbursable/overdue tracked separately |
| Wallet/internal settlement (if used) | posted | ledger - holds |

Exact formulas are product-configured; ledger engine stores canonical posted values and computes availability by rule.

## 7. Transaction types (minimum)
- Cash deposit/withdrawal
- Internal transfer (same tenant)
- External transfer instruction (NEFT/RTGS/IMPS/UPI) — internal leg + settlement leg
- Fee/charge posting
- Interest accrual/posting
- Tax withholding posting
- Refund/reversal
- Loan disbursement/repayment
- Hold placement/release
- Chargeback/dispute adjustment (via workflow)

## 8. Reversals

### 8.1 Rules (CONFIRMED)
- Original posted entry remains unchanged.
- Reversal creates a new journal entry with opposite dr/cr lines referencing original.
- Reversal requires reason, initiator, and approval per policy (maker-checker for manual reversals).
- Full and partial reversal supported only where business-safe; partial reversal creates new entry for partial amount (`PROPOSED DESIGN`).

### 8.2 Example
Original: Debit Cash GL 10,000 / Credit Customer Savings 10,000.
Reversal: Debit Customer Savings 10,000 / Credit Cash GL 10,000, linked to original.

## 9. Holds and liens
- Hold types: amount hold, authorization hold, compliance hold, lien hold.
- Hold reduces available balance immediately when active.
- Lien metadata includes authority/reason/document reference; release requires permission/workflow.
- Expiry for temporary holds; permanent until released for liens.

## 10. Reconciliation (PROPOSED DESIGN)
- Daily: sub-ledger vs GL control accounts.
- Daily: cash/teller/vault vs GL.
- Per cycle: external rail settlement files vs internal payment instructions.
- Breaks create reconciliation cases; suspense used only with controlled workflow.
- No manual silent balance edits.

## 11. Interest, fees, tax
- Interest accrual calculated by configured product rules (day count convention, compounding, posting frequency).
- Calculations use integer paise with `BigInt` guards in the bank engine and `NUMERIC` in PostgreSQL; rounding rules are configured and versioned.
- Fees/taxes posted as separate journal lines/accounts for traceability.
- Tax rules are configurable; statutory applicability validated by bank/tax advisor (`EXTERNAL DEPENDENCY`).

## 12. EOD/BOD interaction
- EOD posts scheduled accruals/charges, runs reconciliation checks, closes business day.
- BOD opens new business day, releases expired holds per policy, processes scheduled SIs.
- See [DAY_END_OPERATIONS.md](DAY_END_OPERATIONS.md).

## 13. Auditability
- Every posting stores actor/system, source, timestamps, correlation/request IDs.
- Financial audit log is append-only and tamper-evident (hash chain/signature strategy `PROPOSED DESIGN`).
- Reports can reproduce balances from journal lines.

## 14. Prohibited actions
- No direct SQL balance patch in normal operations.
- No deleting/overwriting posted journal rows.
- No float/double for money.
- No external rail callback accepted without signature/idempotency validation.