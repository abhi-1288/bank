# AUDIT & TRACEABILITY

## 1. Purpose (CONFIRMED REQUIREMENT)
Provide immutable, tamper-evident audit records for financial, security, and administrative actions.

## 2. Audit scope
- Authentication/session events (login, MFA, logout, failures, revocation).
- RBAC/admin changes (roles, permissions, user assignment, config).
- Customer/KYC actions (create/update/verify/reject/document access).
- Financial postings, reversals, holds, refunds, adjustments.
- Approval workflow actions (submit/approve/reject/delegate/escalate).
- Data exports/report generation/access to sensitive records.
- Platform admin actions.

## 3. Audit event model (PROPOSED DESIGN)
`audit_events` (append-only):
- `event_id` (UUID), `tenant_id` nullable for platform
- `occurred_at` (UTC), `actor_type` (EMPLOYEE/CUSTOMER/PLATFORM/SYSTEM)
- `actor_id`, `actor_role`, `session_id`, `device_id`
- `action` (e.g., `ACCOUNT.FREEZE`)
- `entity_type`, `entity_id`
- `branch_id` nullable
- `before_summary` / `after_summary` (masked)
- `request_id`, `correlation_id`, `ip`, `user_agent_hash`
- `result` (SUCCESS/FAIL/DENIED)
- `payload_hash` / `event_hash` / `prev_event_hash` (tamper evidence)

## 4. Immutability & tamper evidence
- No update/delete on audit rows in normal operation.
- DB permissions deny update/delete to app role.
- Hash chaining per tenant/day stream (`PROPOSED DESIGN`) to detect missing/altered records.
- Optional periodic signing of hash checkpoints (`OPEN DECISION`).
- Store WORM/append-only copies in log archive for high assurance (`PROPOSED DESIGN`).

## 5. Financial audit
- Journal entries/lines immutable (CONFIRMED).
- Reversal links original and reversal entries.
- Every posting includes source, idempotency key, actor/system, timestamps.
- Reconciliation and EOD reports retained.

## 6. Access & privacy
- Audit log access is role-restricted and itself audited.
- PII masked/tokenized in audit payloads; no passwords/secrets/PIN/full card data.
- Customer-facing audit views show limited safe history (e.g., logins, devices).

## 7. Retention
- Financial and core audit records retained per bank policy/regulatory requirement (`EXTERNAL DEPENDENCY`).
- Operational logs tiered (hot/warm/cold).
- Legal hold supported.

## 8. Monitoring & alerts
- Alerts on repeated auth failures, privilege escalation, break-glass use, unusual exports, posting failures, reconciliation breaks.