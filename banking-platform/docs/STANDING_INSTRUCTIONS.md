# STANDING INSTRUCTIONS (SI) / AUTO PAYMENTS

## 1. Purpose
Allow customers/branch-authorized users to schedule recurring or future-dated payments/transfers.

## 2. Supported SI types (PROPOSED DESIGN)
- Internal transfer (own/beneficiary within tenant).
- RD installment funding (system/internal).
- Loan repayment (internal).
- External rail payments (NEFT/IMPS/UPI mandate) — only via authorized integrations (`EXTERNAL DEPENDENCY`).

## 3. SI model
- `si_id`, tenant_id, customer_id, source_account_id, destination_type/id, amount/rule, currency.
- Schedule: one-time future / daily / weekly / monthly / custom cron-like (restricted).
- Start/end dates, next_run_at, max_runs, status.
- Retry policy: attempts, backoff, failure action.
- Approval/step-up required at creation and for sensitive edits.

## 4. Lifecycle
`DRAFT -> ACTIVE -> PAUSED -> COMPLETED / CANCELLED / FAILED_TERMINAL`

## 5. Execution rules
- SI execution creates payment instruction with idempotency key derived from `si_id + scheduled_run_date`.
- Pre-checks: account active, sufficient funds/overdraft policy, limits, beneficiary active, mandate active.
- On failure: retry per policy; notify customer; after max failures pause/terminate per config.
- EOD/BOD scheduler picks due SIs; execution is idempotent and restart-safe.

## 6. Controls
- Customer can view/pause/cancel own SIs.
- Staff actions require permission and audit.
- Amendments audited; sensitive changes may require re-auth.
- Cutoff/holiday calendar respected (`PROPOSED DESIGN`).

## 7. Notifications
- SI created/modified/cancelled.
- Upcoming execution reminder (optional).
- Execution success/failure. 

## 8. SI Scheduling & Failure Handling (PROPOSED DESIGN)

### 8.1 Scheduling
- **Frequency**: Daily, Weekly, Monthly, Quarterly, Yearly, One-time.
- **Dates**: Start Date, End Date (or "Until Cancelled"), Next Execution Date.
- **Holiday Rule**: If execution date falls on holiday, run on `Previous Working Day` or `Next Working Day` (configurable per SI).

### 8.2 Execution Logic
1.  **Pick**: Scheduler picks SIs due today (`next_execution_date <= today` AND `status = ACTIVE`).
2.  **Lock**: Lock SI record to prevent double execution.
3.  **Validate**: Check balance, limits, account status.
4.  **Execute**: Post transaction (Debit Source -> Credit Dest).
5.  **Update**:
    -   Success: Set `last_execution = today`, calculate `next_execution_date`.
    -   Failure: Increment `retry_count`, schedule retry (if configured).

### 8.3 Failure & Retry
- **Insufficient Funds**: Retry same day (e.g., every 2 hours) up to 3 times. If still failed, mark as `FAILED` for today.
- **Max Failures**: If SI fails for `N` consecutive cycles (e.g., 3), status becomes `FAILED_TERMINAL` (or `PAUSED`) and customer is notified.
- **Partial**: No partial execution; all or nothing.

### 8.4 Notifications
- "SI Executed Successfully"
- "SI Execution Failed (Insufficient Funds) - Will Retry"
- "SI Paused due to repeated failures"
 

## 9. SI Examples (PROPOSED DESIGN)

| Scenario | Config | Behavior |
|---|---|---|
| **Monthly Rent** | Freq: Monthly, Day: 5th, Amount: 20000 | Debits on 5th. If 5th is Sunday, runs on 6th (Next Working Day). |
| **RD Installment** | Freq: Monthly, Day: 1st, Amount: 5000 | Debits on 1st. If fails (low balance), retries 3 times. If all fail, RD penalty applies. |
| **Loan Repayment** | Freq: Monthly, Day: 10th, Amount: EMI | Debits on 10th. Critical priority. |
| **One-time Transfer** | Date: 2026-12-25, Amount: 1000 | Runs once on date, then status becomes `COMPLETED`. |
| **Quarterly Bill** | Freq: Quarterly, Day: 15th | Runs every 3 months. |
