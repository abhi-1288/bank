# CASH MANAGEMENT

## 1. Purpose
Define teller/vault cash handling, controls, and reconciliation.

## 2. Scope (CONFIRMED REQUIREMENT)
- Cash deposits and withdrawals.
- Teller operations.
- Cash vault management.
- Branch day opening/closing.
- Teller reconciliation.

## 3. Model (PROPOSED DESIGN)

### 3.1 Entities
- **Vault**: branch-level cash store; opening/closing balance per currency/denomination.
- **Teller drawer/session**: assigned to employee for business day; opening float, cash-in/out, closing balance.
- **Cash transaction**: deposit/withdrawal/exchange/vault transfer with denomination breakdown.
- **Cash transfer**: vault->teller, teller->vault, teller->teller (controlled).

### 3.2 Controls
- Dual control for vault open/close and high-value vault movements.
- Teller session must be open for cash posting.
- Denomination capture for cash-in/out (configurable).
- Daily cash limits per teller/branch/role.
- Negative drawer balance prohibited.
- All cash postings create ledger entries (cash GL vs customer account).

## 4. Workflow
1. Branch day opened by authorized role.
2. Vault opened; opening balance verified.
3. Teller requests/receives cash from vault (maker-checker/dual control).
4. Teller performs cash deposits/withdrawals; receipts generated.
5. End of day: teller settles drawer to vault; reconciliation performed.
6. Vault closed; day close completed.

## 5. Reconciliation
- Teller cash = opening + cash in - cash out - transfers out + transfers in.
- Vault cash = opening + vault in - vault out.
- Physical count vs system count; discrepancies create exception case and require approval.
- GL cash account must reconcile to branch cash totals.

## 6. Audit
- Every cash movement logged with actor, approver, denominations, amount, reference, timestamp.
- No deletion/edit of posted cash transactions; corrections via reversal/adjustment workflow.

## 7. Risks/controls
- Surprise cash verification (`PROPOSED DESIGN`).
- CCTV/physical controls are bank responsibility (`EXTERNAL DEPENDENCY`). 

## 8. Denomination Logic (PROPOSED DESIGN)
- **Configuration**: System must support configurable denominations per currency (e.g., INR: 2000, 500, 200, 100, 50, 20, 10, 5, 2, 1).
- **Transaction Entry**:
  - Teller must input denomination breakdown for cash deposits/withdrawals (optional for small amounts, configurable).
  - System validates `Sum(Denomination * Count) == Total Amount`.
- **Vault/Drawer State**:
  - System tracks denomination-wise balance for Vault and each Teller Drawer.
  - "Cash In" adds to counts; "Cash Out" deducts from counts.
  - Negative denomination counts prevented.
- **Shortage/Excess**:
  - If physical count != system count at EOD, a "Cash Difference" entry is created.
  - Differences posted to "Cash Shortage/Excess" GL (requires HO approval if > threshold).
 

## 9. Cash Exchange (PROPOSED DESIGN)
- **Scenario**: Customer exchanges notes (e.g., 1x500 for 5x100) without account debit/credit.
- **Workflow**:
  - Teller selects "Cash Exchange".
  - Enters "In" denominations (e.g., 500x1).
  - Enters "Out" denominations (e.g., 100x5).
  - System validates `In Total == Out Total`.
  - System updates drawer denomination counts (In +, Out -).
  - No ledger posting to customer account; internal cash movement only.
  - Transaction logged for audit.
