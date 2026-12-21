# BACKUP & RECOVERY (Operational)

## 1. Purpose
Operational runbook companion to [DATABASE_BACKUP.md](DATABASE_BACKUP.md). Covers backup ownership, restore decision flow, and DR coordination.

## 2. Scope
- PostgreSQL (primary system of record)
- Object storage (KYC docs/photos/signatures/statements)
- Redis (ephemeral; rebuildable)
- Configuration/secrets metadata (references only; secrets in vault)

## 3. Roles (PROPOSED DESIGN)
| Role | Responsibility |
|---|---|
| SRE/DBA | Execute backup/restore, verify PITR |
| Security | Approve access, incident classification |
| Product/Bank Ops | Confirm business impact and reconciliation window |
| Compliance | Retention/legal hold guidance |

## 4. Backup policy summary
- PostgreSQL: daily base backup + continuous WAL/PITR (prod). See DATABASE_BACKUP.md.
- Object storage: versioning + bucket replication/backup per provider.
- Redis: persistence optional; treat as cache. No financial truth.
- `db/migrations/V*.sql`: versioned in git.

## 5. Recovery decision tree
1. **Data corruption / bad write** -> stop writes, identify timestamp, PITR restore to isolated env, validate, cutover.
2. **Infra failure** -> failover to replica/standby if available; else restore from backup.
3. **Accidental deletion (config/master data)** -> restore selective record from audited source or PITR sandbox extract; never manual unlogged prod edits.
4. **Ransomware/security incident** -> isolate, preserve evidence, restore from known-clean backup, rotate secrets/keys.

## 6. Validation after restore
- Application health checks pass.
- `public.schema_migrations` version matches expected.
- Ledger integrity: journals balanced; `SUM(debits)=SUM(credits)` per tenant/currency.
- Reconciliation spot checks: account balances vs journal lines.
- Recent transaction sampling with business ops.
- Audit log continuity noted (gap documented).

## 7. Communication
- Incident channel opened.
- Status updates at defined cadence.
- Customer/bank notification per contract/regulation if impact confirmed (`EXTERNAL DEPENDENCY`).

## 8. Evidence
- Restore ticket, timestamps, operator, source backup ID, target time, validation results, approval to resume service.