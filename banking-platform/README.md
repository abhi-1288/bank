# BANK APP — Banking Platform (Planning Workspace)

This folder contains the **planning and documentation** deliverables for **BANK APP**, a production-grade, multi-tenant banking platform designed for regulated financial institutions in India.

## Status

- **Phase:** Planning / specification only (Phase 0)
- **Code:** Not started (no application source, no DB tables, no migrations, no deployment)
- **Approval gate:** Development begins only after explicit approval of this specification package

## What this package contains

- `docs/` — complete project documentation (architecture, database, security, compliance, APIs, operations, product, and delivery plan)
- Cross-referenced specifications for four applications:
  1. **Head Office Portal** (bank-wide administration)
  2. **Branch Portal** (branch operations & teller)
  3. **Customer Banking Portal** (web + mobile-friendly, mobile-first)
  4. **Platform Administration Portal** (tenant/platform operations)

## Confirmed project decisions (from master prompt)

| Decision | Selection |
|---|---|
| Platform | Multi-bank (multi-tenant) |
| Jurisdiction | India |
| Architecture | Modular monolith initially |
| Apps | Head Office, Branch, Customer, Platform Admin |
| Objective | Production-grade |
| Core DB | PostgreSQL |
| Dev DB | Local PostgreSQL on Windows |
| Prod DB | Self-hosted / Neon / Supabase / other approved PostgreSQL |
| UI | Modern, premium, responsive enterprise banking |
| Backend | Java + Spring Boot |
| Frontend | Next.js + React + TypeScript |
| Migrations | Flyway |
| Cache | Redis |
| Deployment | Docker; Kubernetes where justified |

## How to read the docs

1. Start with [`docs/README.md`](docs/README.md) for the index and reading order.
2. Read [`docs/CONTEXT.md`](docs/CONTEXT.md) and [`docs/REQUIREMENTS.md`](docs/REQUIREMENTS.md) for scope.
3. Read [`docs/DECISIONS.md`](docs/DECISIONS.md) and [`docs/RISK_REGISTER.md`](docs/RISK_REGISTER.md) for confirmed choices, assumptions, open decisions, and risks.
4. Use domain docs (ledger, RBAC, workflows, compliance, etc.) for implementation-ready detail.

## Non-negotiables (design constraints)

- Strict tenant isolation (every relevant record scoped to a bank/tenant).
- Financial accuracy: double-entry ledger, immutable posted entries, reversals (never delete/edit posted financial records).
- PostgreSQL `NUMERIC` for money; account numbers as `VARCHAR`.
- Idempotent money-movement APIs; concurrency-safe numbering and posting.
- No regulatory/compliance claims without validation by the participating bank and qualified professionals.
- AI is advisory only; no autonomous payment authorization or override of regulated decisions.

## Next step

Review the documentation package, resolve items marked **OPEN DECISION** / **EXTERNAL DEPENDENCY** in `docs/DECISIONS.md` and `docs/RISK_REGISTER.md`, then issue explicit approval to begin Phase 1 implementation.