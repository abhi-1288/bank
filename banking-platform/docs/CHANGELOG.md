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