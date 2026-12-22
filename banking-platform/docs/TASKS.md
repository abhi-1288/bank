# TASKS / STATUS / BACKLOG

## Current status (PostgreSQL conversion incomplete)
- Existing Next.js 16 / React 19 / TypeScript app in the repository root; no duplicate project was created.
- Backend is Node.js + TypeScript via Route Handlers and `lib/` modules. No Java/Spring Boot/PHP/Python primary backend.
- PostgreSQL migrations V001–V006 in `db/migrations/`, applied by `npm run migrate`.
- Five portal shells exist, but business-data persistence is not complete across them.
- PostgreSQL is the only supported source of truth; missing/unreachable PostgreSQL must surface as an error.
- Legacy sandbox session/store paths and `/api/v1/sandbox` are disabled. The 38 former aggregate actions and their reads return `503`.
- Bank-owner registration and setup return `503` until their relational transaction and persistent session flow exist.
- The synthetic/demo seed command and its database fixtures have been removed. No migration or live database was run as part of this conversion.
- Targeted typecheck/lint/tests for this conversion are pending.

## Phase 0 — Documentation and architecture approval (historical; complete)
- [x] Documentation workspace created.
- [x] Architecture/stack decisions documented and reconciled with the implemented Node.js stack.
- [ ] Stakeholder sign-off on remaining OPEN DECISION items.

## Phase 1 — Multi-tenant foundation (PARTIALLY IMPLEMENTED)
### Architecture and backend
- [x] Single Next.js modular monolith with Route Handlers under `/api/v1`.
- [x] Zod env validation (`.env.example`) and local PostgreSQL bootstrap (`npm run db:setup`).
- [x] PostgreSQL pool, `withTenant(...)` transaction context, RLS with `app.tenant_id`, V004 RLS/scope fixes; no mock-pool fallback.
- [x] RFC 7807-style error responses and honest health endpoint (`/api/health` degraded when DB absent/unreachable).
- [x] Optional Redis via `REDIS_URL` with in-memory fallback; no Docker Compose file in this phase.

### Auth and access
- [x] Signed/HMAC sessions, Argon2id passwords, idle/absolute expiry, lockout.
- [x] DB-backed RBAC with deny-by-default permission checks; legacy sandbox RBAC disabled.
- [ ] Bank-owner signup/setup must create persistent identities and tenant/branch/product configuration transactionally.
- [x] Controlled hierarchy: bank admin creates employees; employees create customers.
- [x] `POST /api/v1/platform/employees` and `POST /api/branch/customers` use tenant-scoped PostgreSQL repositories.

### UI and portals
- [x] Shared MUI/Tailwind design system (`components/ui`) and portal shell.
- [x] Server-side portal/session/permission guards for all five portals.
- [x] Tenant list/provisioning UI, platform health page, OpenAPI 3.1 viewer.
- [x] Light/dark theme, EN/HI strings, mobile bottom navigation.

### Tests and verification
- [x] Vitest suites for RBAC, sessions, validation, password, utils, and bank engine.
- [x] Live PostgreSQL RLS suite (`tests/db-isolation.test.ts`) gated by `RUN_DB_TESTS=1`.
- [ ] Run targeted static checks and unit tests; do not connect to a live DB or run migrations/seeding for this task.

## Phase 1 acceptance criteria
| Criterion | Status |
|---|---|
| Tenant A cannot see Tenant B data (RLS + app scope) | Implemented; live-PG test opt-in |
| Platform admin can provision a tenant | Implemented via `/api/v1/platform/tenants` |
| Bank admin can create employees | Implemented through PostgreSQL identity APIs; portal aggregate UI path is unavailable |
| Employee can create customers | Implemented through PostgreSQL identity APIs; portal aggregate UI path is unavailable |
| API returns 401/403 correctly | Implemented via `authorizeApi` |
| Health is honest about DB state | Implemented (503 degraded when DB absent/unreachable) |
| All five portals persist business data | Incomplete; see remaining workflows below |

## Phase 2 — Auth & employee management (NEXT; requires approval)
- OIDC/Auth.js integration and MFA/step-up.
- Password policy hardening, lockout tuning, login history/device tracking.
- Employee CRUD, assignment, transfer history, session management.

## Phase 3 — RBAC & workflow engine
- ABAC and data-scope enforcement.
- Workflow definition/versioning, approval inbox/actions/delegation/escalation/SLA.
- Universal maker-checker enforcement in all sandbox actions.

## Phase 4 — Customer & KYC
- Customer master/search, KYC case/documents/photo/signature, verification workflow, screening hooks.

## Phase 5 — Accounts & ledger
- Product config base, account-number engine, account lifecycle, GL/journal/balances/holds, idempotent posting, reversals.

## Phase 6 — Transactions & branch ops
- Cash deposit/withdrawal, teller/vault sessions, internal transfers, day open/close, statements, receipts, reconciliation.

## Phase 7 — Deposits & products
- Savings/current/FD/RD/sweep-in, interest accrual/posting, maturity instructions, charges/taxes.

## Phase 8 — Loans/cards/cheques/DD
- Loan lifecycle, cards, cheque book/stop payment/clearing, DD/Pay Order.

## Phase 9 — Customer digital banking
- Beneficiaries, transfers, SI, profile/KYC updates, complaints/disputes, device/security settings.

## Phase 10 — External integrations
- UPI/IMPS/NEFT/RTGS/FASTag adapters, webhooks, reconciliation, retry/runbooks. All current rail behavior is sandbox-only.

## Phase 11 — Compliance/audit/reporting
- Audit evidence exports, regulatory data sets, AML/fraud cases, retention/holds.

## Phase 12 — Production readiness
- Performance/load tests, security/pen tests, DR/PITR drills, operational handover, go-live review.

## Definition of done (per feature)
- Functional requirement and acceptance criteria.
- Data model/migration with RLS.
- API contract with validation and RFC 7807 errors.
- UI flow and error states.
- RBAC/audit review.
- Happy + negative tests.
- Docs updated in the same change.

## Next steps for user
1. Review this reconciliation and close remaining OPEN DECISION items.
2. Approve Phase 2 scope before starting OIDC/MFA/employee-management work.
3. Implement and test each remaining relational repository and portal read model before enabling its route. Do not restore synthetic/demo seed rows.
