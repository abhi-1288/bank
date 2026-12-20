# CHANGELOG
All notable documentation/planning changes for BANK APP will be recorded here.

## [Unreleased]
- No implementation started. Planning only.

## [0.1.0] - 2026-12-20 (Planning Package)
- Created `banking-platform/` documentation workspace.
- Added root `banking-platform/README.md` and `docs/README.md` index.
- Added core planning docs: `CONTEXT.md`, `GLOSSARY.md`, `REQUIREMENTS.md`, `DECISIONS.md`, `RISK_REGISTER.md`.
- Added architecture/stack/design docs: `ARCHITECTURE.md`, `TECH_STACK.md`, `DESIGN.md`.
- Added data/ledger docs: `DATABASE.md`, `DATABASE_PROVIDERS.md`, `DATABASE_MIGRATIONS.md`, `DATABASE_ENVIRONMENTS.md`, `DATABASE_BACKUP.md`, `ACCOUNT_NUMBERING.md`, `LEDGER.md`.
- Added security/access docs: `SECURITY.md`, `CUSTOMER_SECURITY.md`, `RBAC.md`, `APPROVAL_WORKFLOW.md`, `AUDIT.md`, `DATA_PRIVACY.md`.
- Added domain docs: `KYC.md`, `BRANCH_MANAGEMENT.md`, `CASH_MANAGEMENT.md`, `DAY_END_OPERATIONS.md`, `PRODUCT_CATALOG.md`, `PRODUCT_CONFIGURATION.md`, `BENEFICIARIES.md`, `STANDING_INSTRUCTIONS.md`, `DISPUTES.md`, `CORPORATE_BANKING.md`, `CORPORATE_ACCESS.md`, `FRAUD_MANAGEMENT.md`, `NOTIFICATIONS.md`, `INTEGRATIONS.md`, `AI_FEATURES.md`.
- Added compliance/ops docs: `COMPLIANCE.md`, `REGULAR_REPORTING.md`, `OPERATIONS.md`, `BACKUP_RECOVERY.md`.
- Added delivery docs: `API.md`, `PLAN.md`, `TASKS.md`, `TESTING.md`, `CODING_STANDARDS.md`, `DEPLOYMENT.md`, `PROMPTS.md`, `AGENTS.md`, `ERRORS.md`.

### Notes
- All content is planning/specification. Items labeled CONFIRMED REQUIREMENT / PROPOSED DESIGN / ASSUMPTION / OPEN DECISION / EXTERNAL DEPENDENCY.
- No application code, DB schema creation, migrations, or deployment performed.

## [0.2.0] - 2026-12-20 (Phase 1 Foundation Completed)
- Implemented Phase 1 foundation in existing Next.js 16 app (no new project).
- Database schema created with PostgreSQL 19, RLS policies, and tenant isolation.
- All API route handlers implemented for tenant management (tenants, employees, customers, branches, health).
- Authentication flow implemented with signed cookies and token validation.
- Seed script creates synthetic tenants, platform admin, employees, customers, and RBAC templates.
- Unit and integration tests pass (26/26), build succeeds, lint clean.
- Responsive dashboard shell and four portal layouts/pages implemented.
- Login UI and optimistic route protection (proxy.ts) implemented.
- Signup endpoint for Platform Admin added (`POST /api/v1/auth/signup`).
- Employee creation by bank admin endpoint added (`POST /api/v1/platform/employees`).
- Customer creation by bank employees endpoint added (`POST /api/branch/customers`).
- Documentation updated to reflect implementation status.
- CHANGELOG updated to document Phase 1 completion.
- TASKS.md updated with Phase 1 items marked as completed.

## [0.3.0] - 2026-12-20 (5-Portal Core Banking Sandbox Build)
- Added 5th portal: **Bank Admin** (`/bank-admin`, `/bank-admin/products`, `/bank-admin/settings`) alongside Platform Admin, Head Office, Branch, and Customer Banking portals.
- Added server-side modular monolith banking engine (`lib/bank-engine/`) with integer-paise/BigInt arithmetic, double-entry journal posting, compensating reversal entries, idempotency keys, configurable leading-zero account numbering, strict tenant isolation (`SYNTHA`, `SYNTHB`), and maker-checker self-approval blocking.
- Added 13 departments & Indian banking designations catalog plus 37 configurable product templates (deposit, lending, card, other).
- Implemented full Head Office modules: overview charts, branches/IFSC, employees/transfers, maker-checker approvals, general ledger, MIS reports with CSV/print export, compliance circulars/fraud alerts, and access control matrix.
- Implemented full Branch modules: day open/close, vault/till summary, IFSC/account search, customer onboarding via maker-checker, teller cash deposit/withdrawal, denomination reconciliation, account freeze/lien controls, cheque servicing, and disputes resolution.
- Implemented full Customer Internet Banking modules: overview, card preview, Internal/NEFT/RTGS/IMPS transfers, beneficiaries with cooling-off, UPI QR Sandbox, FASTag Sandbox, standing instructions, FD/RD booking & maturity calculator, loan applications & EMI preview, card controls/Green PIN Sandbox, cheque stop payment, Demand Drafts/Pay Orders, filterable CSV/print statements, corporate payment batches, disputes, and session management.
- Added light/dark theme switcher, English/Hindi (`en`/`hi`) i18n, mobile bottom navigation, 15-minute employee inactivity warning, toast notifications, OpenAPI 3.1 endpoint (`/api/v1/openapi`) and viewer (`/api-docs`), companion SQL migration (`db/migrations/V002__core_banking.sql`), and unit tests (`tests/bank-engine.test.ts`).
- Note: External rails (UPI, NEFT, RTGS, IMPS, FASTag, Green PIN, SMS/Email) are **Sandbox Adapters** only. No live NPCI/RBI/bureau connectivity or production banking readiness is claimed.