# DATABASE ENVIRONMENTS

## 1. Environment matrix (CONFIRMED REQUIREMENT)

| Env | DB | Data | Purpose | Access |
|---|---|---|---|---|
| Development | Local PostgreSQL on Windows | Synthetic only | Feature dev | Developers |
| Testing/CI | Local PostgreSQL via `npm run db:setup`; no container/Compose setup | Synthetic/fixtures | Automated tests | CI |
| Staging | Managed/self-hosted PostgreSQL | Sanitized/synthetic | Pre-prod validation | Restricted ops/dev |
| Production | Approved PostgreSQL provider | Real tenant data | Live operations | Strictly controlled |

## 2. Configuration (PROPOSED DESIGN)
- Config via env vars/secrets manager; never hard-coded.
- Separate credentials per env and per role (app/migration/read-only).
- `APP_ENV=development|test|staging|production`.
- DB naming: `bankapp_dev`, `bankapp_test`, `bankapp_staging`, `bankapp_prod` (or per-tenant dedicated DB names).

## 3. Data rules
- Production data never copied to dev/test without masking/anonymization and approval.
- Synthetic test data only in dev/test (CONFIRMED).
- Staging uses sanitized subset or synthetic data.
- PII masking required in logs across all envs.

## 4. Access controls
- Dev: local access only.
- Test/CI: ephemeral credentials.
- Staging: VPN/private access, MFA, audit.
- Prod: private network, break-glass only, MFA, full audit, no direct developer write access.

## 5. Promotion flow
`local -> CI -> staging -> production`
- Same migration artifacts.
- Same SQL migrations; container images are a future target.
- Schema changes applied via SQL migration runner in pipeline/release process.

## 6. Environment-specific settings
| Setting | Dev | Staging | Prod |
|---|---|---|---|
| TLS | optional/local | required | required |
| RLS | enabled | enabled | enabled |
| Backups | optional | required | required + PITR |
| Debug logs | limited | limited | minimal/structured |
| External integrations | mocks/sandbox | sandbox | production partners |