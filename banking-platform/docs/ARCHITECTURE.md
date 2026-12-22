# ARCHITECTURE — BANK APP

## 1. Architectural summary (CONFIRMED REQUIREMENT)
BANK APP is a **single modular monolith** with five portal surfaces: Platform Admin, Bank Admin, Head Office, Branch, and Customer Internet Banking. It is multi-tenant (multi-bank), India-focused, and built on Next.js 16 App Router Route Handlers plus Node.js/TypeScript `lib/` modules and PostgreSQL. PostgreSQL is the only supported source of truth for business data. The migration of all portal workflows is incomplete; unavailable legacy routes return `503` rather than acknowledge unpersisted writes. Production/regulatory readiness is not claimed.

## 2. Architecture principles
- **Tenant isolation by default**: every tenant-owned read/write is scoped by authenticated tenant context (`withTenant`, RLS).
- **Financial correctness over convenience**: balanced double-entry journals, append-only posted records, compensating reversals, idempotency.
- **Defense in depth**: app authorization + DB constraints + PostgreSQL RLS + audit.
- **Deny by default**: permissions must be explicitly granted; no client-only authorization.
- **Configuration over hard-coding**: products, numbering, workflows, limits, designations.
- **No silent assumptions**: external/regulatory dependencies are explicit.

## 3. System context (current)
```text
[Platform Admin] [Bank Admin] [Head Office] [Branch] [Customer]
        \            |            |          |         /
         \           |            |          |        /
          -> Next.js 16 App Router (one deployment)
               -> app/api/**/route.ts (REST under /api/v1)
               -> lib/ modules (auth, rbac, db, tenant, bank-engine, identity, audit)
                    -> PostgreSQL (tenant_id + RLS)
                    -> Optional Redis (cache/rate limit; in-memory fallback)
```

A separate Spring Boot/Java API, API gateway, or per-portal deployment does **not** exist in this phase. Those remain future options.

## 4. Module decomposition
| Module | Responsibility |
|---|---|
| `lib/auth` | Signed sessions, login/logout, password hashing, lockout, idle/absolute expiry |
| `lib/rbac` | Permission catalogue, role templates, portal access, maker-checker guards |
| `lib/db` | `pg` pool, tenant-scoped transactions, DB-unavailable handling |
| `lib/tenant` | Tenant resolution and provisioning with RBAC seeding |
| `lib/identity` | Controlled employee/customer identity creation |
| `lib/bank-engine` | Integer-paise math and domain rules; legacy in-memory store is disabled |
| `lib/audit` | Platform and tenant audit writes |
| `lib/http` | RFC 7807 problem responses |
| `lib/cache` | Optional Redis/in-memory rate limiting |
| `components/ui`, `components/layout` | Shared design system and portal shell |

`PROPOSED DESIGN`: extract high-scale modules into separate services only when justified.

## 5. Tenancy architecture
### 5.1 Tenant model (CONFIRMED REQUIREMENT)
- Every bank is a tenant with an immutable UUID `tenant_id`.
- Tenant-owned tables include `tenant_id` (NOT NULL where applicable) and tenant-first indexes.
- Tenant context comes from the authenticated session, never from client input.

### 5.2 Isolation mechanism
- `withTenant(tenantId, fn)` opens a transaction and sets `app.tenant_id` with `set_config(..., true)`.
- V001 and V004 enable and **force** RLS on tenant tables with `USING`/`WITH CHECK` policies.
- Application queries still include explicit tenant filters; RLS is the backstop.
- Platform tables (`platform.*`) are accessed through database-backed roles and audited helpers.

### 5.3 PostgreSQL-only persistence
- Business reads and writes must use relational PostgreSQL repositories and tenant-scoped transactions.
- Missing or unreachable PostgreSQL is an error; the application does not create an empty mock pool or switch writes to memory.
- Legacy `sbx.*` sessions are rejected. The `/api/v1/sandbox` aggregate endpoint and bank-owner onboarding return `503` until their relational workflows are complete.
- Health reports `degraded` when `DATABASE_URL` is missing or PostgreSQL is unreachable.

## 6. Portal topology
| Portal | Route group | Audience | Current behavior |
|---|---|---|---|
| Platform Admin | `(platform)/platform` | Platform operators | Tenant provisioning, health, platform RBAC |
| Bank Admin | `(bank-admin)/bank-admin` | Bank owner/admin | Bank setup, products, settings |
| Head Office | `(head-office)/head-office` | HO staff | Branches, employees, approvals, ledger, reports |
| Branch | `(branch)/branch` | Branch staff | Customers, cash, day operations, services |
| Customer | `(customer)/customer` | Customers | Internet banking, payments, deposits/loans, statements |

All five portal route groups currently run in one Next.js deployment with a shared design system. Separate apps/BFFs are future options.

## 7. Backend architecture (Node.js/TypeScript)
```text
Route Handler (validation, authz, RFC 7807 errors)
  -> lib/identity or lib/bank-engine use case
    -> Domain module (invariants, calculators, workflow rules)
      -> Repository layer (pg queries, tenant-aware)
        -> PostgreSQL
Cross-cutting: session auth, tenant context, audit, cache/rate limit, health
```

Key patterns:
- Command/query separation where useful; idempotency for money movement and external side effects.
- Optimistic/row locks for sequence allocation and posting where needed.
- Append-only journals; reversals are compensating entries.
- External integrations for UPI/NEFT/RTGS/IMPS/FASTag/SMS/Email are not live; legacy sandbox business actions are disabled.

## 8. Data architecture
- PostgreSQL is the system of record for config, identity, ledger, and audit.
- Redis is optional and never the source of financial truth.
- Object storage, KYC documents, and real rail integrations are future work.
- `NUMERIC` for money in SQL; integer paise with `BigInt` guards in the engine; `VARCHAR` for account numbers.

## 9. Security architecture summary
See [SECURITY.md](SECURITY.md). Key points: signed sessions, Argon2id, RBAC, tenant isolation, RLS, audit, secrets via env, rate limits, deny-by-default.

## 10. Observability
- Structured console logging with request/correlation IDs where available.
- `/api/health` returns `ok` only with a real, reachable PostgreSQL connection; otherwise `503 degraded`.
- `/api/v1/platform/health` is RBAC-gated for platform operators.
- OpenTelemetry/pino/winston are future choices.

## 11. Deployment (current and future)
- Current: local Windows development with `npm run dev` and PostgreSQL configured by `npm run db:setup`.
- Future: containers and Kubernetes where justified; no Docker/Compose artifacts in Phase 1.

## 12. Key decisions
See [DECISIONS.md](DECISIONS.md). Critical: modular monolith, PostgreSQL core, RLS + app isolation, sandbox-only integrations, no Firestore ledger.

## 13. Future evolution (non-binding)
- Extract high-scale modules (notifications, reporting, fraud scoring) if needed.
- Add OIDC/Auth.js and MFA in later auth phases.
- Add CI/CD, container manifests, and production observability.
