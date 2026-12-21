# DATABASE PROVIDERS

## 1. Policy (CONFIRMED REQUIREMENT)
- Core DB: PostgreSQL.
- Dev: local PostgreSQL on Windows.
- Prod: self-hosted PostgreSQL, Neon PostgreSQL, Supabase PostgreSQL, or another approved PostgreSQL provider.
- No unnecessary provider-specific dependency. `scripts/migrate.mjs` SQL migrations must run on all approved targets.

## 2. Supported environments

| Environment | Provider | Purpose |
|---|---|---|
| Development | Local PostgreSQL on Windows | Developer workflow, fast iteration |
| Testing/CI | Local PostgreSQL via `npm run db:setup`; no Testcontainers/Compose setup | Automated tests |
| Staging | Managed or self-hosted PostgreSQL mirroring prod | Pre-prod validation |
| Production | Self-hosted / Neon / Supabase / approved | Live tenant data |

## 3. Provider comparison (current options; final choice open)

| Factor | Local/self-hosted | Neon | Supabase PostgreSQL |
|---|---|---|---|
| Control | High | Medium | Medium |
| Ops burden | Higher | Lower | Lower |
| HA/PITR | You manage | Provider-managed options | Provider-managed options |
| Network/private connectivity | Full control | Depends plan | Depends plan |
| Extensions | You control | Limited to supported | Limited to supported |
| Cost model | Infra + ops | Usage/plan | Usage/plan |
| Portability | High | High if standard PG features | High if standard PG features |

`ASSUMPTION`: Final provider selected per bank/tenant tier based on compliance, residency, RTO/RPO, and cost.

## 4. Portability rules (PROPOSED DESIGN)
- Use standard PostgreSQL features first: schemas, indexes, constraints, RLS, JSONB, partitioning, `timestamptz`, `numeric`.
- Avoid provider-specific extensions unless gated and documented.
- No dependency on Supabase-only APIs for core banking. If Supabase used, use PostgreSQL directly.
- No Firestore/Dynamo/etc. for core ledger.
- Keep connection config via env/secret manager.
- Use TLS connections in all non-local environments.

## 5. Local Windows dev setup (PROPOSED DESIGN)
- Install PostgreSQL 16+ on Windows.
- Create roles: `bankapp_admin` (migration), `bankapp_app` (runtime), `bankapp_readonly` (reporting).
- DBs: `bankapp_dev`, `bankapp_test`.
- Enable `pg_stat_statements` (optional) and `uuid-ossp`/`pgcrypto` only if required.
- Store local credentials in `.env.local` (not committed).

## 6. Production requirements
- TLS required.
- Automated backups + PITR.
- Encryption at rest.
- Private network access preferred.
- Role separation (app/migration/read-only).
- Monitoring (connections, replication lag, storage, slow queries).
- Connection pooling (PgBouncer/managed) for app scale (`PROPOSED DESIGN`).

## 7. Open decisions
- Provider per deployment tier (O-012 related).
- Managed pooling choice.
- Extension allowlist.