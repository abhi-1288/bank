# CHANGELOG

All notable documentation and implementation changes for BANK APP are recorded here.

## [Unreleased]
- Current: Phase 1 foundation and 5-portal sandbox are implemented in the existing repository.
- Remaining roadmap phases and production deployment require explicit approval.

## [0.4.0] - 2026-12-21 (Phase 1 reconciliation and foundation fixes)
- Reconciled all architecture/stack docs to the actual Node.js + TypeScript + Next.js + PostgreSQL implementation; removed Java/Spring Boot/Flyway/Maven/Gradle/JUnit/BigDecimal wording.
- Added `db/migrations/V004__phase1_foundation_fixes.sql`: allows `BANK_ADMIN` role/session values and forces consistent RLS policies on all tenant-owned tables.
- Fixed `/api/health` to report `503 degraded` when `DATABASE_URL` is absent or the pool is in mock mode.
- Implemented real identity creation in `POST /api/v1/platform/employees` (bank admin -> employee) and `POST /api/branch/customers` (employee -> customer) for sandbox and PostgreSQL modes.
- Added missing RBAC guards to sandbox approval, cheque-book, dispute, corporate-batch, and notification actions; notification marking is now limited to the signed-in user.
- Added validated creation payload schemas and tests; current suite is 35 declared Vitest tests (31 pass, 4 DB isolation tests opt-in).
- Documented controlled hierarchy: bank owner signup bootstraps a bank; employees and customers are created only by authorized roles.
- Updated `TASKS.md`, `TECH_STACK.md`, `ARCHITECTURE.md`, `TESTING.md`, `CODING_STANDARDS.md`, and related docs to current status.

## [0.3.0] - 2026-12-20 (5-Portal Core Banking Sandbox Build)
- Added 5th portal: Bank Admin (`/bank-admin`, `/bank-admin/products`, `/bank-admin/settings`) alongside Platform Admin, Head Office, Branch, and Customer Banking.
- Added server-side modular monolith banking engine with integer-paise/BigInt arithmetic, double-entry journals, compensating reversals, idempotency, configurable account numbering, strict tenant isolation, and maker-checker self-approval blocking.
- Added 13 departments, Indian banking designations, and 37 configurable product templates.
- Implemented Head Office, Branch, and Customer modules, sandbox rail adapters, light/dark theme, EN/HI i18n, mobile navigation, OpenAPI 3.1 endpoint, and companion SQL migrations V002/V003.
- Note: UPI, NEFT, RTGS, IMPS, FASTag, Green PIN, and SMS/Email are sandbox adapters only. No live NPCI/RBI/bureau connectivity or production banking readiness is claimed.

## [0.2.0] - 2026-12-20 (Phase 1 Foundation Completed)
- Implemented Phase 1 foundation in the existing Next.js app (no new project).
- PostgreSQL baseline migration V001 with RLS policies and tenant isolation.
- Tenant, employee, customer, branch, health, and auth route handlers.
- Signed-cookie auth, RBAC templates, synthetic seed data, and five portal shells.
- Build, lint, and typecheck passed; documentation updated to reflect implementation status.

## [0.1.0] - 2026-12-20 (Planning Package)
- Created the `banking-platform/` documentation workspace and core specification docs.
- Historical note: this release was planning/specification only and was superseded by v0.2.0/v0.3.0 implementation work.
