# BRANCH MANAGEMENT

## 1. Purpose
Define branch master data, lifecycle, staffing, and operational controls for each tenant bank.

## 2. Branch entity (CONFIRMED REQUIREMENT)
- Branch belongs to one tenant/bank.
- Fields (PROPOSED): branch_id, tenant_id, branch_code, name, IFSC, MICR (optional), address, geo, phone/email, timezone, business calendar, status, open_date, close_date.
- IFSC stored as VARCHAR(11), validated format, unique per tenant (and globally unique in practice) (`PROPOSED DESIGN`).
- HO creates/manages branches and IFSCs.

## 3. Branch lifecycle
`PROPOSED DESIGN`: Draft -> Pending Approval -> Active -> Temporarily Closed -> Closed/Merged.
- Closure/merge requires HO approval, no pending cash/vault imbalance, customer/account migration plan.

## 4. Staffing & access
- Employees assigned to branch with effective dates (history retained).
- Branch Manager manages authorized branch employees within scope (CONFIRMED).
- HO controls branch assignment/transfer policies (CONFIRMED).
- ABAC enforces branch scope for teller/CSO actions; HO roles may have cross-branch view.

## 5. Branch operations
- Day open/close (see DAY_END_OPERATIONS.md).
- Cash vault and teller sessions (see CASH_MANAGEMENT.md).
- Customer servicing, account opening, KYC, cash txns, approvals.
- Branch reconciliation and reports.

## 6. Branch dashboard (PROPOSED DESIGN)
- Day status, cash position, pending approvals, pending service requests.
- Today's deposits/withdrawals/transfers counts and totals.
- KYC pending queue, exception queue, SLA breaches.
- No cross-tenant data; branch-scoped by default.

## 7. Controls
- Branch config changes (IFSC, status, limits) audited and approval-controlled.
- Sensitive actions require branch manager/HO permissions.
- Branch holiday/cutoff calendar maintained per tenant/branch (`PROPOSED DESIGN`).

## 8. Reports
- Branch performance, cash summary, transaction summary, KYC/account opening funnel, complaints, reconciliation status. 

## 9. Bank User/Employee Operations (CONFIRMED REQUIREMENT)
Branch and HO portals must support comprehensive employee lifecycle management:
- **Search**: Find employees by Name, ID, Role, Status.
- **Create/Onboard**: Capture full profile, assign role/dept, generate credentials.
- **Update**: Edit contact info, address, designation (requires approval).
- **Assign**: Map to Branch, Department, Role.
- **Block/Unblock**: Temporarily suspend access (e.g., lost device, suspicious activity) without termination.
- **Delete/Terminate**: Offboard employee (revoke access, archive data).
- **User Actions**: Reset password, unlock account, force logout, view audit log.
 

## 10. Bank Calendar & Scheduling (CONFIRMED REQUIREMENT)
To support accurate EOD/BOD and interest calculation:
- **Weekly Schedule**: Configure working days (e.g., Mon-Fri, Mon-Sat).
- **Weekly Offs**: Define fixed weekly holidays (e.g., Sunday, 2nd/4th Saturday).
- **Public Holidays**: Annual holiday calendar configuration (national/state/local).
- **Day Start/End**: Define standard operating hours and cutoff times for transactions.
- **Impact**: Non-working days are skipped for T+N settlement, clearing, and "business day" calculations.
 

## 11. Customer Management (Branch)
Branch staff must be able to manage the full customer lifecycle:
- **Create/Onboard**: New customer registration (Individual/Corporate).
- **Search**: Find by ID, name, mobile, account number (see REQUIREMENTS.md).
- **Update**: Edit contact details, address, nominee (sensitive fields require approval).
- **Block/Unblock**: Freeze account access or specific channels (Debit Freeze, etc.).
- **Delete/Close**: Soft delete/close customer profile only when all accounts are closed and no dues remain.

