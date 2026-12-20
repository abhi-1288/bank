# TASKS / BACKLOG (Planning)

## Phase 0 — Documentation and architecture approval
- [x] Create documentation workspace
- [ ] Stakeholder review of docs
- [ ] Resolve OPEN DECISION items (O-001..O-018)
- [ ] Security/compliance review of proposed controls
- [ ] Approve architecture and phase-1 scope

## Phase 1 — Multi-tenant foundation (COMPLETED)
### Functional
- [x] Tenant provisioning, status lifecycle, branding/config.
- [x] Platform admin authentication boundary.
### Technical
- [x] Next.js 16 App Router foundation (replacing planned Spring Boot skeleton per decision).
- [x] PostgreSQL baseline + migration V001 (via scripts/migrate.mjs).
- [x] RLS tenant context pattern (`app.tenant_id`).
- [x] Optional Redis cache/rate-limit backend with in-memory fallback.
- [x] Next.js app shells for 4 portals (PLATFORM, HEAD_OFFICE, BRANCH, CUSTOMER).
### Security
- [x] TLS/secrets baseline, audit skeleton.
### Tests/acceptance
- [x] Tenant isolation integration tests (26 tests pass, RLS enforced).
- [x] Migration startup in clean env (`npm run db:setup` + `npm run migrate`).
- [x] Health checks and observability (`/api/health`, platform health page).
- [x] Signup endpoint for Platform Admin (`POST /api/v1/auth/signup`).
- [x] Employee creation by bank admin (`POST /api/v1/platform/employees`).
- [x] Customer creation by bank employees (`POST /api/branch/customers`).

## Phase 2 — Auth & employee management
- OIDC/OAuth2 integration.
- MFA, password policies, lockout.
- Employee CRUD, assignment, transfer history.
- Session management (15-min idle employees).
- Login history/device tracking.

## Phase 3 — RBAC & workflow engine
- Permission catalog and role templates.
- ABAC enforcement.
- Workflow definition/versioning.
- Approval inbox/actions/delegation/escalation/SLA.
- Maker-checker enforcement.

## Phase 4 — Customer & KYC
- Customer master/search.
- KYC case/documents/photo/signature.
- Verification workflow.
- Screening integration hooks.
- Customer profile updates.

## Phase 5 — Accounts & ledger
- Product config base.
- Account-number engine.
- Account lifecycle.
- GL/journal/balances/holds/line items.
- Idempotent posting service.
- Reversal workflow.

## Phase 6 — Transactions & branch ops
- Cash deposit/withdrawal.
- Teller/vault sessions.
- Internal transfers.
- Branch day open/close.
- Statements and receipts.
- Reconciliation basics.

## Phase 7 — Deposits & products
- Savings/current/FD/RD/sweep-in.
- Interest accrual/posting jobs.
- Maturity instructions.
- Charges/taxes.

## Phase 8 — Loans/cards/cheques/DD
- Loan application/underwriting/sanction/disbursement.
- Repayment schedule, foreclosure, overdue/NPA.
- Card request/lifecycle integration.
- Cheque book/stop cheque/clearing.
- DD issuance/cancellation.

## Phase 9 — Customer digital banking
- Customer dashboard/accounts/transactions.
- Beneficiaries and transfer flows.
- SI, profile/KYC updates.
- Complaints/disputes.
- Device/security settings.

## Phase 10 — External integrations
- UPI/IMPS/NEFT/RTGS adapters.
- FASTag partner integration.
- Webhook handling/reconciliation.
- Failure/retry/runbooks.

## Phase 11 — Compliance/audit/reporting
- Audit evidence exports.
- Regulatory report data sets.
- AML/fraud case management.
- Retention/holds.

## Phase 12 — Production readiness
- Performance/load tests.
- Security/pen tests.
- DR/PITR restore drills.
- Operational handover.
- Go-live readiness review.

## Per-task minimum checklist
- Functional requirement + acceptance criteria.
- Data model/migration impact.
- API contract.
- UI states.
- Security/RBAC/tenant checks.
- Audit/logging.
- Tests (unit/integration/e2e as applicable).
- Docs updated. 

## 13. Phase Acceptance Criteria (Key)

| Phase | Acceptance Criteria (Must Pass) |
|---|---|
| **1. Foundation** | 1. Tenant A cannot see Tenant B data (RLS test).<br>2. Platform Admin can provision a new tenant.<br>3. CI pipeline builds and runs tests. |
| **2. Auth** | 1. Employee cannot login without MFA.<br>2. Session expires after 15m inactivity.<br>3. Password complexity enforced. |
| **3. RBAC** | 1. Maker cannot approve their own request.<br>2. Branch user cannot access HO functions.<br>3. Audit log captures all permission changes. |
| **4. KYC** | 1. Account cannot be opened without KYC.<br>2. Document upload is encrypted and private.<br>3. KYC approval requires authorized role. |
| **5. Ledger** | 1. Sum(Debits) == Sum(Credits) for all journals.<br>2. Idempotent API prevents double-posting.<br>3. Account balance matches ledger history. |
| **6. Ops** | 1. Teller cannot close day with cash mismatch.<br>2. Cash deposit updates ledger and drawer instantly.<br>3. Vault transfer requires dual control. |
| **10. Integrations** | 1. UPI transaction success updates balance.<br>2. Failed callback does not double-credit.<br>3. Reconciliation report identifies breaks. |
 

## 14. Detailed Phase 1 Backlog (Foundation)

| ID | Task | Description | Acceptance Criteria |
|---|---|---|---|
| **[x] 1.1** | **Repo Setup** | Init Monorepo (Backend/Frontend/Docs). Configure Gradle/Maven & npm/pnpm workspaces. | Repo builds locally; CI pipeline runs lint/test. |
| **[x] 1.2** | **DB Setup** | Docker Compose for Postgres 16 + Redis. Configure Flyway. | `npm run db:setup` starts DB; `npm run migrate` runs V001. |
| **[x] 1.3** | **Tenant Schema** | Create `platform.tenants` table and RLS policies. | Can create tenant; RLS prevents cross-tenant select. |
| **[x] 1.4** | **Backend Core** | Next.js Route Handlers + tenant context filter. Global error handling (RFC 7807). | API returns 401/403 correctly; Tenant ID resolved from session, never client input. |
| **[x] 1.5** | **Auth Skeleton** | Signed session cookie + token validation. Platform Admin login. | Platform Admin can log in and see dashboard. |
| **[x] 1.6** | **Frontend Shell** | Next.js App Router (Admin, HO, Branch, Customer). Shared UI lib. | All 4 apps start; shared component renders. |
| **[x] 1.7** | **Tenant UI** | Platform Admin screens to List/Create Tenants. | Can provision a new tenant via UI. |
| **[x] 1.8** | **Audit Base** | `audit_events` table and audit helpers. | DB changes create audit records. |
| **[x] 1.9** | **Observability** | Health checks (`/api/health`, platform health page). | `/api/health` returns ok when DB reachable. |
| **[x] 1.10** | **Security Base** | Secrets via `.env.local` (not committed). TLS/secrets baseline. | No real credentials hardcoded; synthetic data only. |

## 15. Next Steps for User
1. **Review** this documentation package.
2. **Resolve** OPEN DECISION items in `DECISIONS.md`.
3. **Approve** Phase 1 scope.
4. **Authorize** start of development (Phase 1).

## 16. Sandbox 5-Portal Implementation Status (v0.3.0)
- [x] 5 portals wired: Platform Admin, Bank Admin, Head Office, Branch, Customer Internet Banking
- [x] Server-side modular monolith banking engine with double-entry ledger, compensating reversals, idempotency, and tenant isolation
- [x] Maker-checker workflow queue with server-enforced self-approval blocking
- [x] 37 banking product templates, 13 departments & Indian designations, configurable account numbering
- [x] Customer digital banking including FD/RD calculator, loan EMI preview, cards, cheques, DD/Pay Order, statements (CSV/print), corporate batches, disputes, and session security
- [x] Sandbox Adapters for UPI QR, NEFT, RTGS, IMPS, FASTag, Green PIN, and Email/SMS logging (not connected to live NPCI/RBI)
- [x] OpenAPI 3.1 spec (`/api/v1/openapi`) & `/api-docs` viewer, dual theme (Light/Dark), EN/HI i18n, mobile bottom nav
- [x] Companion PostgreSQL migration (`db/migrations/V002__core_banking.sql`) with RLS policies
- [ ] Production readiness (HSM, live NPCI/RBI rails, licensed KYC/bureau integrations, formal security audit, DR drills) remains out of scope for this sandbox build

