# DATABASE MIGRATIONS

## 1. Tooling (CONFIRMED REQUIREMENT)
Use versioned SQL migrations applied by `scripts/migrate.mjs` (`npm run migrate`).

## 2. Principles (PROPOSED DESIGN)
- Migrations are versioned, immutable once applied in shared/staging/prod.
- Forward-only in production; rollback via compensating migration or restore (per risk).
- Backward-compatible migrations for rolling deployments.
- No manual ad-hoc schema changes in staging/prod.
- Every migration reviewed for tenant isolation, data safety, and performance.

## 3. Naming/versioning
- Versioned: `V###__description.sql` is the convention in use (`V001`–`V004` exist).
- Repeatable: `R__view_or_function_name.sql` (use sparingly).
- No undo scripts are in use; use forward-fix migrations.

## 4. Migration workflow
1. Developer creates migration locally.
2. Run against local PostgreSQL via `npm run migrate`; no Testcontainers setup exists.
3. CI (future) runs `npm run migrate` on a clean DB; no CI workflow exists yet.
4. Staging apply before prod.
5. Prod apply during controlled release window (or automated with checks).

## 5. Safety rules
- Add columns nullable/default-safe first; backfill; then enforce NOT NULL.
- Create indexes concurrently in prod where needed (`CONCURRENTLY` cannot run in transaction; the current runner wraps migrations in a transaction; `CREATE INDEX CONCURRENTLY` needs a runner enhancement).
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