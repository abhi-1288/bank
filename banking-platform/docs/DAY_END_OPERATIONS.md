# DAY-END / DAY-BEGIN OPERATIONS

## 1. Purpose
Define branch/business-day lifecycle and controlled EOD/BOD processing.

## 2. Concepts (PROPOSED DESIGN)
- **Business day**: tenant/bank-defined day per calendar/cutoffs.
- **Branch day**: branch operational state for teller/cash activities.
- **System EOD/BOD**: scheduled jobs for accruals, SI, reports, reconciliation.

## 3. Branch day states
`CLOSED -> OPENING_PENDING_CHECKS -> OPEN -> CLOSING_PENDING_RECONCILIATION -> CLOSED`

## 4. Day open (BOD) checklist
- Previous day closed/reconciled (or exception approved).
- Vault opening balance confirmed.
- Teller sessions can open.
- Business date advanced per calendar (holidays/weekends configurable).
- System jobs: process scheduled SI due, mature FD/RD actions, generate alerts.

## 5. Day close (EOD) checklist
- All teller sessions closed and reconciled.
- Vault balanced and closed.
- No pending unposted cash transactions.
- Pending approval items reviewed/escalated per SLA.
- Branch cash GL reconciled.
- EOD reports generated.

## 6. System EOD jobs (PROPOSED DESIGN)
- Interest accrual posting (savings/loan as configured).
- Fee/charge posting.
- SI execution/retry handling.
- Overdue/NPA classification updates.
- Dormant/inactive flags.
- Statement/report snapshots.
- Reconciliation extracts.
- Audit/ledger integrity checks.

## 7. Controls
- EOD is idempotent and restartable by step.
- Job runs recorded with status, start/end, counts, errors.
- Failure creates ops alert and blocks dependent steps.
- Manual override requires HO/ops permission, reason, and audit.

## 8. Cutoffs (OPEN DECISION)
- Per product/rail cutoffs (NEFT/RTGS/IMPS/UPI/clearing) configured by bank.
- Transactions after cutoff post to next business day per policy.