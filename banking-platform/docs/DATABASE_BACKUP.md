# DATABASE BACKUP & RECOVERY

## 1. Objectives (CONFIRMED REQUIREMENT)
- Protect financial and audit data from loss/corruption.
- Support point-in-time recovery (PITR) in production.
- Verify restores regularly.

## 2. Backup strategy (PROPOSED DESIGN)

| Backup type | Frequency | Retention | Use |
|---|---|---|---|
| Full base backup | Daily | 30-90 days (config) | Baseline restore |
| WAL/archive for PITR | Continuous | Per RPO window | Point-in-time restore |
| Logical export (selective) | As needed | Controlled | Data migration/audit extract (not primary DR) |
| Snapshot (provider) | Daily/provider policy | Per policy | Fast infra recovery |

## 3. Requirements
- Backups encrypted at rest and in transit.
- Stored in separate failure domain/region as approved.
- Access restricted and audited.
- Integrity checks (checksums) on backup artifacts.
- Backup jobs monitored with alerts on failure.

## 4. RPO/RTO (OPEN DECISION O-012)
| Tier | RPO target (example) | RTO target (example) |
|---|---:|---:|
| Standard | <= 15 min | <= 4 hrs |
| Premium | <= 5 min | <= 1 hr |
| Dedicated bank | Contracted | Contracted |

Final values require bank/infra agreement.

## 5. Restore procedure
1. Declare incident and stop writes if corruption suspected.
2. Identify restore point (timestamp/tx boundary).
3. Restore base backup to isolated environment.
4. Replay WAL to target time (PITR).
5. Validate integrity (ledger balance checks, counts, checksums, key smoke tests).
6. Cut over application.
7. Reconcile post-restore transactions and document incident.

## 6. Testing
- Quarterly restore drill (minimum) (`PROPOSED DESIGN`).
- Post-major migration restore test.
- Document restore time and gaps.

## 7. Special considerations
- Ledger/audit tables require highest protection; no partial restore that breaks integrity.
- Object storage (documents/images) backed up/versioned separately.
- Redis is cache/ephemeral; not source of financial truth. 

## 8. Backup Verification & Restore Drills (PROPOSED DESIGN)

| Check | Frequency | Owner | Success Criteria |
|---|---|---|---|
| **Backup Job Status** | Daily (Automated) | Ops/SRE | Job completes successfully; logs show no errors. |
| **WAL Archiving** | Continuous (Monitored) | Ops/SRE | No gaps in WAL sequence; archive lag < threshold. |
| **Restore Test (Isolated)** | Monthly | DBA/Ops | Restore to new instance succeeds; DB starts. |
| **Integrity Check** | Monthly | DBA | `pg_dump` schema verify; key table row counts match. |
| **Full DR Drill** | Quarterly | SRE/Security | Restore + App connect + Smoke test passes within RTO. |
| **Ledger Reconciliation** | Post-Restore | Finance/Tech | Sum(debits) == Sum(credits); balances match snapshot. |

**Drill Log**: Maintain a log of all restore tests including: Date, Restorer, Duration, Data Loss (RPO actual), Issues Found, Sign-off.

## 9. Runbook: Point-in-Time Recovery (Simplified)

1. **Identify Target Time**: Determine exact timestamp before corruption/error (e.g., `2026-12-20 10:00:00 UTC`).
2. **Provision Target**: Spin up new DB instance (same version/config).
3. **Restore Base**: Load latest full base backup taken before target time.
4. **Replay WAL**: Configure `recovery_target_time` and replay WAL archives up to target.
5. **Verify**: Start DB, run integrity checks (see above).
6. **Switchover**: Update app connection string to new DB (maintenance window).
7. **Post-Mortem**: Document cause and gap.
 

## 10. Detailed Step-by-Step Restore Runbook (PROPOSED DESIGN)

**Scenario**: Production Database Corruption / Accidental Deletion.
**Goal**: Restore to Point-in-Time (PITR) with minimal data loss.

### Phase 1: Assessment & Containment (0-15 mins)
1.  **Alert**: Monitoring detects DB error or data inconsistency.
2.  **Triage**: DBA confirms corruption.
3.  **Stop Writes**:
    -   Scale down Application pods to 0 (or enable Maintenance Mode).
    -   Revoke write access for all users except DBA.
    -   *Critical*: Prevent new transactions from creating a "split-brain" or diverging from restore point.
4.  **Identify Target**: Determine `recovery_target_time` (UTC) immediately before the bad event.

### Phase 2: Provision & Restore (15-60 mins)
5.  **Provision**: Create new empty PostgreSQL instance (same version/major).
6.  **Base Restore**: Download latest Base Backup (from S3/Blob) to new instance.
7.  **Configure Recovery**:
    -   Set `restore_command` to fetch WALs.
    -   Set `recovery_target_time = 'YYYY-MM-DD HH:MM:SS UTC'`.
    -   Set `recovery_target_action = 'promote'`.
8.  **Replay**: Start PostgreSQL. Monitor logs for WAL replay progress.
9.  **Wait**: DB will pause/promote once target time is reached.

### Phase 3: Validation (60-90 mins)
10. **Connect**: DBA connects via secure bastion.
11. **Integrity Check**:
    -   Check `pg_control` state.
    -   Run `CHECKSUM` on critical tables (if enabled).
    -   **Financial Check**: Run `SELECT sum(debit), sum(credit) FROM journal_lines;` (Must match).
    -   **Data Check**: Verify the specific corrupted/deleted record is present (if restoring from before deletion) or gone (if restoring before corruption).
12. **Smoke Test**: Connect a test instance of the App to the new DB. Login, view balance.

### Phase 4: Cutover (90-120 mins)
13. **Switch**: Update Production App config (Secrets/Env) to point to New DB Host.
14. **Restart**: Scale up Application pods.
15. **Verify**: Monitor logs for connection errors. Perform live transaction test (e.g., login, check balance).
16. **Cleanup**: Archive the old corrupted DB (do not delete yet) for forensics.
17. **Notify**: Inform stakeholders of completion and data loss window (RPO).

**Total Estimated Time**: 2 Hours (depends on DB size and WAL replay speed).
