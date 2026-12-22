# BANK APP

Multi-bank digital banking platform built as a single Next.js 16 / React 19 / TypeScript modular monolith with a Node.js TypeScript backend (`app/api` Route Handlers + `lib/` modules) and PostgreSQL.

The application is **PostgreSQL-only for persistent workflows**. It has no in-memory business-data fallback and no synthetic/demo database seeding. Several PostgreSQL identity, tenant, authentication, session, account-number, and journal paths exist, but the full five-portal workflow migration is incomplete; the legacy aggregate sandbox endpoint and bank-owner onboarding return `503` rather than report unpersisted writes as successful. This is not production/regulatory ready and has no live banking-network integrations.

## Portals
- `/platform` — Platform Admin
- `/bank-admin` — Bank Admin (bank owner setup, products, settings)
- `/head-office` — Head Office
- `/branch` — Branch
- `/customer` — Customer Internet Banking

## Windows quick start
```powershell
npm install
copy .env.example .env.local
```

Configure `POSTGRES_ADMIN_URL` in `.env.local` for a local PostgreSQL admin connection, then:
```powershell
npm run db:setup
npm run migrate
npm run dev
```

Open http://localhost:3000.

PostgreSQL must be configured and reachable. `/api/health` reports `503 degraded` otherwise. Do not expect demo users, banks, customers, accounts, balances, or sessions: the seed command and in-memory sandbox workflows have been removed/disabled.

## Persistence coverage

The tenant and platform authentication/session APIs and selected relational identity and core-banking repositories use PostgreSQL. Remaining gaps include bank-owner registration/setup, all 38 actions and aggregate reads formerly handled by `/api/v1/sandbox`, and relational repositories for the rest of the portal business data (including cash operations, products/configuration, deposits/loans, cards, cheque books, beneficiary/UPI/FASTag services, disputes, alerts, circulars, and customer transfers). Those routes are explicitly unavailable until their PostgreSQL transactions and read models are implemented. The PostgreSQL identity repository also requires migrations through `V006`.

## Verification
```powershell
npm run typecheck
npm run lint
npm run test
npm run build
```

Optional live PostgreSQL RLS tests:
```powershell
$env:RUN_DB_TESTS = "1"
npm run test
Remove-Item Env:RUN_DB_TESTS
```

Full documentation: [banking-platform/README.md](banking-platform/README.md).
