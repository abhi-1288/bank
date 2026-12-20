# DATABASE MIGRATIONS

## 1. Tooling (CONFIRMED REQUIREMENT)
Use Flyway for schema migrations.

## 2. Principles (PROPOSED DESIGN)
- Migrations are versioned, immutable once applied in shared/staging/prod.
- Forward-only in production; rollback via compensating migration or restore (per risk).
- Backward-compatible migrations for rolling deployments.
- No manual ad-hoc schema changes in staging/prod.
- Every migration reviewed for tenant isolation, data safety, and performance.

## 3. Naming/versioning
- Versioned: `VYYYYMMDD_HHMM__short_description.sql` or `V###__description.sql` (pick one convention before Phase 1).
- Repeatable: `R__view_or_function_name.sql` (use sparingly).
- Undo scripts only for local/dev if Flyway Teams used; not relied on for prod.

## 4. Migration workflow
1. Developer creates migration locally.
2. Run against local Postgres and Testcontainers.
3. CI runs `flyway migrate` on clean DB + existing DB snapshot.
4. Staging apply before prod.
5. Prod apply during controlled release window (or automated with checks).

## 5. Safety rules
- Add columns nullable/default-safe first; backfill; then enforce NOT NULL.
- Create indexes concurrently in prod where needed (`CONCURRENTLY` cannot run in transaction; use Flyway non-transactional migration).
- Avoid long locks on hot tables (journal/audit). Use batched backfills.
- Never drop/rename critical columns in same release as app dependency removal.
- For financial tables: additive changes only; no destructive change to posted data.

## 6. RLS/tenancy migrations
- New tenant-owned table checklist: `tenant_id` column, FK, tenant index, RLS enabled, policies created, grants set.
- Migration must include RLS policy and tests.

## 7. Seed/reference data
- System reference data (permissions, global config keys) via versioned migrations or controlled seed scripts.
- Tenant-specific config via application provisioning flow, not hard-coded migrations.

## 8. Rollback strategy
- Preferred: forward fix migration.
- For failed deploy: app rollback compatible with schema; or restore PITR if destructive/corrupting (rare, emergency).
- Maintain pre-migration backup/snapshot for prod releases.

## 9. Ownership
- DBA/architecture review required for ledger, RLS, large-table index, and partition migrations.