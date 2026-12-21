# BANK APP

Multi-bank digital banking platform built as a single Next.js 16 / React 19 / TypeScript modular monolith with a Node.js TypeScript backend (`app/api` Route Handlers + `lib/` modules) and PostgreSQL.

The current build is a **Phase 1 foundation + 5-portal sandbox** using synthetic data only. It does not include live banking-network integrations or production/regulatory readiness.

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
npm run seed
npm run dev
```

Open http://localhost:3000.

The app can also run without PostgreSQL in sandbox mode; `/api/health` reports `503 degraded` until a real database is configured and reachable.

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
