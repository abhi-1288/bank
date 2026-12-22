# PLAN

## 1. Delivery approach
Phased delivery in the existing Next.js repository. PostgreSQL authentication, tenancy, and selected identity/core-banking paths exist, but business-data persistence is incomplete across the five portals. Synthetic/demo seed data and memory-backed workflows are disabled; any route not backed by a relational PostgreSQL repository must remain unavailable.

## 2. Phase summary
### Phase 0 — Documentation and architecture approval (COMPLETE/historical)
- Documentation package created and reconciled with the implemented Node.js/TypeScript stack.

### Phase 1 — Multi-tenant foundation (COMPLETED)
- Next.js 16 App Router, React 19, TypeScript, shared MUI/Tailwind design system.
- Node.js TypeScript backend via Route Handlers and `lib/` modules.
- PostgreSQL migrations V001–V004, RLS via `app.tenant_id`, optional Redis fallback.
- Signed-session auth foundation, tenant isolation, RBAC catalogue/role templates, five portal layouts.
- Health endpoint, RFC 7807 errors, OpenAPI 3.1 viewer, Vitest suites.
- No live integrations, real customer data, CI pipeline, or production deployment.

### Phase 2 — Auth & employee management (NEXT; approval required)
- OIDC/Auth.js integration, MFA/step-up, password policy, lockout tuning, login history/device tracking, employee CRUD/transfers.

### Phase 3 — RBAC & workflow engine
- ABAC/data scopes, workflow definitions, approval inbox/actions/delegation/escalation/SLA, universal maker-checker enforcement.

### Phase 4 — Customer & KYC
- Customer master/search, KYC case/documents, verification workflow, screening hooks.

### Phase 5 — Accounts & ledger
- Product config, account numbering, account lifecycle, GL/journals/balances/holds, idempotent posting, reversals.

### Phase 6 — Transactions & branch ops
- Cash, teller/vault, internal transfers, day open/close, statements, receipts, reconciliation.

### Phase 7 — Deposits & products
- Savings/current/FD/RD/sweep-in, interest jobs, maturity instructions, charges/taxes.

### Phase 8 — Loans/cards/cheques/DD
- Loan lifecycle, cards, cheques, DD/Pay Order.

### Phase 9 — Customer digital banking
- Beneficiaries, transfers, SI, profile/KYC updates, disputes, device/security settings.

### Phase 10 — External integrations
- UPI/IMPS/NEFT/RTGS/FASTag adapters, webhooks, reconciliation, runbooks. Current adapters are sandbox-only.

### Phase 11 — Compliance/audit/reporting
- Audit exports, regulatory data sets, AML/fraud cases, retention/holds.

### Phase 12 — Production readiness
- Performance, security testing, DR drills, operational handover, go-live review.

## 3. Current gate
| Gate | Status |
|---|---|
| Phase 1 foundation | Implemented |
| 5-portal business-data persistence | Incomplete; legacy aggregate endpoint and owner onboarding return `503` |
| RLS tenant isolation | Implemented; live-PG tests opt-in via `RUN_DB_TESTS=1` |
| Local build/lint/typecheck/tests | Green locally; 4 DB tests skipped without live PostgreSQL |
| CI/CD pipeline | Not configured |
| Phase 2 start | Awaiting explicit approval |

## 4. Team shape (PROPOSED)
| Role | Count | Focus |
|---|---|---|
| Product Owner | 1 | Scope, acceptance, sign-off |
| Backend/Node.js devs | 2 | Route handlers, domain modules, DB/RLS, integrations |
| Frontend devs | 2 | All five portal surfaces and shared design system |
| QA | 1 | Vitest, optional live-PG tests, future E2E |
| Security/Compliance | 1 | RBAC, audit, threat review, regulatory evidence |

## 5. Rules
- No phase starts without explicit approval.
- Every feature follows the definition of done in `TASKS.md`.
- No real customer data or live rail integration in sandbox phases.
- Docs and tests move with code changes.
