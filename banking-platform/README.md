# BANK APP — Banking Platform

This folder contains the BANK APP documentation. The Phase 1 foundation is implemented in the repository root (`app/`, `lib/`, `db/`, `scripts/`, `tests/`); no duplicate project was created.

- **Phase:** PostgreSQL persistence foundation; migration of five-portal workflows remains incomplete.
- **Code:** Existing Next.js 16 / React 19 / TypeScript app with Node.js TypeScript modules, PostgreSQL migrations/RLS, and Vitest tests.
- **Data:** No synthetic/demo database seed rows or in-memory business-data fallback. PostgreSQL is required for persistent workflows.
- **Approval gate:** Remaining roadmap phases and production deployment require explicit approval.

## Implemented portal surfaces
1. Platform Admin (`/platform`) — tenant provisioning, platform health, platform RBAC.
2. Bank Admin (`/bank-admin`) — bank setup, products, branding, numbering, settings.
3. Head Office (`/head-office`) — branches, employees, approvals, ledger, reports, compliance.
4. Branch (`/branch`) — customers, cash, day operations, services.
5. Customer Internet Banking (`/customer`) — payments, deposits/loans, cards, statements, profile.

## Stack
| Layer | Choice |
|---|---|
| Frontend | Next.js 16 App Router + React 19 + TypeScript |
| Backend | Node.js + TypeScript via Route Handlers and `lib/` modules |
| Core DB | PostgreSQL with `tenant_id` and RLS |
| Migrations | `db/migrations/V*.sql` applied by `npm run migrate` |
| Cache | Optional Redis via `REDIS_URL` with in-memory fallback |
| Tests | Vitest; live-PG RLS tests opt-in via `RUN_DB_TESTS=1` |
| Deployment target (future) | Containers/Kubernetes where justified; no artifacts in Phase 1 |

## Documentation index
Start with [docs/README.md](docs/README.md). Key files:
- [ARCHITECTURE.md](docs/ARCHITECTURE.md)
- [TECH_STACK.md](docs/TECH_STACK.md)
- [DECISIONS.md](docs/DECISIONS.md)
- [TASKS.md](docs/TASKS.md)
- [CHANGELOG.md](docs/CHANGELOG.md)

## Local verification (Windows)
```powershell
npm install
npm run typecheck
npm run lint
npm run test
npm run build
```

Database setup requires a local PostgreSQL admin connection string in `POSTGRES_ADMIN_URL`:
```powershell
copy .env.example .env.local
npm run db:setup
npm run migrate
npm run dev
```

The former seed command has been removed. Bank-owner registration/setup and the legacy aggregate sandbox actions return `503` until their PostgreSQL repositories are implemented. See [docs/TASKS.md](docs/TASKS.md) for exact coverage and remaining work.
