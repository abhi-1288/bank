# OPERATIONS

## 1. Purpose
Define production operations model for BANK APP.

## 2. Operating model (PROPOSED DESIGN)
- SRE/ops owns platform availability, monitoring, backups, deployments.
- Bank ops owns business operations (day-end, approvals, exceptions).
- Compliance owns reporting/review workflows.
- Security owns incident response and access governance.

## 3. Monitoring & alerting
- Metrics: API latency/error rate, DB health, replication lag, Redis, queue/outbox lag, job failures, reconciliation breaks.
- Logs: structured JSON, centralized, PII-masked.
- Traces: distributed tracing for critical flows.
- Alerts: P1 security/ledger/outage, P2 degraded, P3 non-urgent.

## 4. Key runbooks
- Login/MFA outage.
- Payment rail outage/unknown status.
- Posting failure/reconciliation break.
- DB failover/PITR restore.
- Redis outage/degraded mode.
- Certificate/secret rotation.
- Incident/breach response.

## 5. Job operations
- Scheduler for EOD/BOD, interest accrual, SI, notifications, reconciliation.
- Idempotent jobs with run records and retry policy.
- Manual rerun requires permission and audit.

## 6. Support model
- L1 support: customer/staff issues, ticket triage.
- L2: ops/engineering investigation.
- L3: security/DB/architecture.
- Platform admin support tools are tenant-scoped and audited.

## 7. Capacity & performance
- Monitor TPS, posting latency, DB connections, storage growth.
- Quarterly capacity review.
- Load/perf tests before major releases.

## 8. Change management
- PR review, CI gates, staging verification, release approval.
- Emergency change with post-incident review. 

## 9. On-Call & Incident Management (PROPOSED DESIGN)

### 9.1 Severity Levels
| Level | Definition | Response Time | Example |
|---|---|---|---|
| **SEV-1 (Critical)** | System down, data loss risk, security breach, ledger imbalance. | 15 min (24/7) | DB down, API 500s > 5%, unauthorized access. |
| **SEV-2 (High)** | Major feature broken, no workaround, significant impact. | 30 min (Business Hours) | UPI down, Login failing for all, EOD stuck. |
| **SEV-3 (Medium)** | Feature degraded, workaround exists. | 4 hours | Slow reports, one notification channel down. |
| **SEV-4 (Low)** | Minor bug, cosmetic, no user impact. | Next Business Day | Typo, UI alignment. |

### 9.2 Incident Roles
- **Incident Commander (IC)**: Leads response, communicates status.
- **Tech Lead**: Investigates and fixes.
- **Comms Lead**: Updates stakeholders/customers.

### 9.3 Incident Lifecycle
1.  **Detect**: Alert or User Report.
2.  **Acknowledge**: On-call accepts page.
3.  **Triage**: Assess severity and impact.
4.  **Mitigate**: Restore service (rollback, failover, block traffic).
5.  **Resolve**: Fix root cause.
6.  **Post-Mortem**: Blameless review, action items.

## 10. Escalation Matrix

| Level | Role | Contact | When |
|---|---|---|---|
| **L1** | On-Call Engineer | Pager/Slack | First responder (SEV-1/2). |
| **L2** | Tech Lead / DBA | Phone | If not resolved in 30m or DB/Security issue. |
| **L3** | CTO / Architect | Phone | Major outage > 1h, data breach. |
| **Business** | Ops Manager | Phone | Business impact decision (e.g., "Stop EOD"). |
 

## 11. Incident Response Checklist (SEV-1/2)

### Phase 1: Detection & Triage
- [ ] **Acknowledge** alert (PagerDuty/Slack).
- [ ] **Assess Impact**: Is it one tenant or all? Is money moving? Is data safe?
- [ ] **Declare Incident**: Create incident channel (e.g., `#inc-sev1-2026-12-20`).
- [ ] **Assign Roles**: IC, Tech Lead.

### Phase 2: Mitigation (Stop the Bleeding)
- [ ] **Communication**: Post initial status ("Investigating issue with payments").
- [ ] **Containment**:
    -   If bad deploy: **Rollback** immediately.
    -   If bad actor: **Block IP/User**.
    -   If DB load: **Scale up / Kill queries**.
    -   If data corruption risk: **Stop Writes** (Maintenance Mode).
- [ ] **Verify**: Confirm system is stable (even if degraded).

### Phase 3: Resolution & Recovery
- [ ] **Fix**: Apply hotfix or configuration change.
- [ ] **Verify**: Test fix in staging (if possible) then prod.
- [ ] **Restore**: Re-enable traffic/writes.
- [ ] **Monitor**: Watch error rates for 30 mins.

### Phase 4: Closure
- [ ] **Communicate**: "Issue resolved."
- [ ] **Cleanup**: Remove temp blocks/access.
- [ ] **Post-Mortem**: Schedule within 24 hours.
 

## 12. Post-Mortem Template (Blameless)

**Incident**: [Title/ID]
**Date**: [YYYY-MM-DD]
**Severity**: [SEV-1/2/3]
**Duration**: [Start Time] to [End Time] (Total: X mins)
**Impact**: [e.g., 5% of UPI txns failed; 0 data loss]

### 1. Summary
Brief description of what happened.

### 2. Timeline (UTC)
- HH:MM - Alert fired
- HH:MM - Engineer acknowledged
- HH:MM - Root cause identified
- HH:MM - Fix deployed
- HH:MM - Resolved

### 3. Root Cause
- What failed? (e.g., DB connection pool exhausted due to slow query)
- Why did it fail? (e.g., Missing index on new column)

### 4. Resolution
- How was it fixed? (e.g., Added index, restarted pods)

### 5. Lessons Learned
- What went well?
- What went wrong?
- Where did we get lucky?

### 6. Action Items
| Action | Owner | Due Date | Type |
|---|---|---|---|
| Add index to `accounts` table | DBA | 2026-12-22 | Fix |
| Add alert for connection pool usage | SRE | 2026-12-25 | Prevent |
| Update runbook | Ops | 2026-12-21 | Process |
