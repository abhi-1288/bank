# APPROVAL WORKFLOW ENGINE

## 1. Purpose (CONFIRMED REQUIREMENT)
Provide a reusable, configurable workflow engine for maker-checker and multi-step approvals across banking and administrative actions.

## 2. Supported capabilities
- Maker-checker.
- Single-level and multi-level approvals.
- Amount-based approval limits.
- Department-based approvals.
- Branch-based approvals.
- Head Office approvals.
- Rejection with reasons.
- Resubmission.
- Delegation.
- Escalation.
- Approval history.
- SLA tracking.
- Notifications.

## 3. Mandatory controls
- No employee may approve their own restricted financial or administrative action.
- Approval decision requires authenticated user, permission, tenant scope, and (where applicable) branch scope.
- Sensitive approvals may require step-up MFA/re-auth (`PROPOSED DESIGN`).
- All actions are audited (who, when, what, before/after, reason, correlation ID).

## 4. Workflow model (PROPOSED DESIGN)

### 4.1 Definition
`workflow_definition` (tenant-scoped, versioned):
- `action_type` (e.g., ACCOUNT_OPENING, KYC_UPDATE, LOAN_APPROVAL, HIGH_VALUE_TRANSFER)
- `trigger_conditions` (amount range, product, branch, department, risk)
- `steps[]` (level, approver role/permission, quorum, SLA, escalation target)
- `active_version`, `effective_from`

### 4.2 Instance
`workflow_instance`:
- references definition version
- `entity_type/entity_id` (account application, transfer, employee transfer etc.)
- `maker_user_id`, `maker_branch_id`
- status: `DRAFT|PENDING|APPROVED|REJECTED|ESCALATED|CANCELLED|EXPIRED`
- timestamps, SLA due

### 4.3 Task
`approval_task`:
- level, assignee role/user/group
- status: `PENDING|APPROVED|REJECTED|DELEGATED|ESCALATED|CANCELLED`
- decision reason/comment (required for reject)
- acted_by, acted_at

## 5. State machine

```text
DRAFT -> PENDING -> APPROVED
                 -> REJECTED -> (RESUBMITTED) -> PENDING
                 -> ESCALATED -> PENDING/APPROVED/REJECTED
PENDING/ESCALATED -> CANCELLED (authorized)
PENDING -> EXPIRED (SLA policy)
```

Rules:
- Rejection requires reason.
- Resubmission creates new task history / new instance version link (never overwrites prior decisions).
- Approval executes business action only after final required approval and revalidation of limits/state.

## 6. Actions requiring workflow (CONFIRMED REQUIREMENT)
- Account opening
- KYC
- FD/RD
- Loans
- Cards
- Cheque books
- Demand drafts
- Employee promotions
- Employee transfers
- Account closures
- High-value transactions
- Sensitive profile changes

Additional proposed actions (PROPOSED DESIGN): limit changes, rate/product config changes, manual ledger reversal, freeze/unfreeze, beneficiary cooling override, user role grant, break-glass access.

## 7. Amount/limit-based routing (PROPOSED DESIGN)
Example:
- Up to INR X: Branch Manager (1 level)
- INR X–Y: Branch Manager + HO Ops (2 levels)
- Above Y / high risk: HO Risk/Compliance + HO Approver

Actual thresholds are tenant-configured (`OPEN DECISION` O-014).

## 8. Delegation and escalation
- Delegation: assignee delegates to eligible user/role with same or higher authority; original task marked delegated; audit retained.
- Escalation: automatic on SLA breach or manual by authorized supervisor; escalates to configured role.
- SLA timers: business-hours/calendar aware per tenant (`PROPOSED DESIGN`).

## 9. API/UX requirements
- Queue views: My pending approvals, my requests, branch queue, HO queue.
- Filters: action type, status, age, SLA breach, amount, branch.
- Detail view shows full history, maker data, diffs, documents, comments.
- Actions: approve/reject/delegate/escalate/cancel (permissioned).
- Customer portal shows request status in plain language.

## 10. Failure and consistency
- Approval and business effect commit atomically where possible; otherwise use saga with compensating state and clear "pending execution" status.
- Final execution revalidates: maker != approver, limits, account state, balance, KYC status, duplicates.

## 11. Reporting
- Pending by age/SLA breach.
- Approval turnaround time.
- Rejection reasons.
- User activity (for audit, access-controlled).