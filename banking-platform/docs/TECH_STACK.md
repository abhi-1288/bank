# TECH STACK

## 1. Confirmed stack (CONFIRMED REQUIREMENT)

| Layer | Choice |
|---|---|
| Runtime | Node.js LTS (installed Node is used locally; pin in `package.json`/engines later) |
| Frontend | Next.js 16 App Router + React 19 + TypeScript |
| Backend | Node.js + TypeScript in Next.js Route Handlers and `lib/` domain modules (single modular monolith; no NestJS/Prisma dependency) |
| Core DB | PostgreSQL (docs target 16+; exact server version is environment-specific) |
| Migrations | `db/migrations/V*.sql` applied by `scripts/migrate.mjs` (`npm run migrate`) |
| Cache | Optional Redis via `REDIS_URL` with in-memory fallback |
| Auth | `jose` signed session cookies + `@node-rs/argon2` password hashing |
| API docs | Custom OpenAPI 3.1 route `/api/v1/openapi` and `/api-docs` viewer |
| Tests | Vitest, including optional live-PostgreSQL RLS tests gated by `RUN_DB_TESTS=1` |
| Deployment target (future) | Containers/Kubernetes where justified; no Dockerfiles or Compose files in Phase 1 |

## 2. Current implementation detail

### 2.1 Backend
| Concern | Current choice |
|---|---|
| HTTP entry points | `app/api/**/route.ts` (REST under `/api/v1`) |
| Domain modules | `lib/auth`, `lib/rbac`, `lib/db`, `lib/tenant`, `lib/bank-engine`, `lib/identity`, `lib/audit`, `lib/http` |
| Validation | Zod schemas in `lib/validation.ts` plus domain invariants |
| Persistence | `pg` (node-postgres) with tenant-aware `withTenant(...)` transactions |
| Money | PostgreSQL `NUMERIC`; bank engine uses integer paise with `BigInt` guards; APIs use validated decimal strings (never floats) |
| Errors | RFC 7807-style problems from `lib/http/problem.ts` |
| Auth | Signed/HMAC cookies, Argon2id, idle/absolute expiry, lockout, RBAC gates |
| Observability | `/api/health`, platform health page, basic structured console logging |

### 2.2 Frontend
| Concern | Current choice |
|---|---|
| Framework | Next.js 16 App Router + React 19 + TypeScript |
| UI | MUI 9 + Tailwind CSS 4 utilities, `clsx`/`tailwind-merge`, lucide icons, Recharts |
| Portal surfaces | Platform Admin, Bank Admin, Head Office, Branch, Customer Internet Banking |
| State/data | Server components and Route Handlers; no TanStack Query adoption yet |
| i18n | Custom `lib/i18n/translations.ts` (`en`/`hi`); no next-intl adoption |
| Testing | Vitest; no React Testing Library/Playwright setup yet |

### 2.3 Data and infrastructure
| Concern | Current choice |
|---|---|
| PostgreSQL | System of record; RLS policies with `app.tenant_id` |
| Redis | Optional cache/rate-limit backend; in-memory fallback when `REDIS_URL` is unset |
| Secrets | Environment variables in `.env.local` (not committed); no secrets manager integration yet |
| CI/CD | Local npm scripts only; no `.github/workflows` pipeline in Phase 1 |
| Containers/K8s | Future targets; no manifests in Phase 1 |

## 3. Version policy (PROPOSED DESIGN)
- Pin stable versions and commit the lockfile when it is introduced.
- Avoid end-of-life runtimes in production.
- Keep migrations forward-compatible with rolling deploys.
- Review dependency and security updates before adoption.

## 4. Explicit non-choices
- Firebase Firestore as the core financial ledger — not used.
- Floating-point money types — not used.
- Java/Spring Boot, PHP, or Python as the primary backend — not used.
- Spreadsheet/manual ledger as source of truth — not used.

## 5. Open decisions
- Auth.js/custom OIDC service vs managed IdP (O-003).
- Exact production observability stack (O-017).
- Container/Kubernetes topology for production (future).
