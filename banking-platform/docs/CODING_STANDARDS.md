# CODING STANDARDS (Next.js / TypeScript)

## 1. General
- Keep code modular, readable, and consistent with existing patterns.
- Prefer explicit domain names over abbreviations.
- No secrets in code, logs, tests, or docs.
- Money uses PostgreSQL `NUMERIC`; the bank engine uses integer paise with `BigInt` guards; APIs use validated decimal strings. Never float/double.

## 2. Backend (Node.js/TypeScript)
- HTTP entry points live in `app/api/**/route.ts`; domain logic lives in `lib/<module>/`.
- Layer direction: Route Handler -> application/use-case module -> domain rules -> repository (`pg`) -> PostgreSQL.
- Validate all inputs at the boundary with Zod; enforce invariants in domain modules.
- Use explicit dependency imports/factories; avoid hidden global state except the documented sandbox store and dev pool.
- Scope every tenant query with `withTenant(...)` and explicit `tenant_id` filters.
- Wrap failures in RFC 7807 problems via `lib/http/problem.ts`; never leak stack traces or secrets.
- Log structured metadata (correlation/tenant/actor IDs) without PII.
- Use forward migrations in `db/migrations/`; apply with `npm run migrate`.

## 3. Database
- Every tenant-owned table includes `tenant_id` and a RLS policy; V004 forces RLS where applicable.
- `NUMERIC` for money, `VARCHAR` for account numbers.
- Add indexes for tenant + lookup columns.
- No destructive update/delete on posted financial or audit history; reversals only.

## 4. Frontend (Next.js/React/TypeScript)
- TypeScript strict mode.
- Server-side authorization checks; never trust client-only gating.
- Shared design system in `components/ui`; portal shell in `components/layout`.
- Validate forms with Zod/react-hook-form where used; show explicit error and empty states.
- Keep user-facing strings in `lib/i18n/translations.ts` when they need `en`/`hi` support.
- Mask sensitive values by default.

## 5. Testing
- Vitest unit tests for domain rules, validation, RBAC, sessions, and password handling.
- Live PostgreSQL RLS tests are opt-in via `RUN_DB_TESTS=1`.
- Every financial rule needs a balanced/negative case; every identity action needs an authorization-denied case.
- No Testcontainers/JUnit/Mockito in this repository.

## 6. Definition of done
- Requirements, schema (with RLS), API contract, UI flow, RBAC/audit, and happy/negative tests are covered.
- `npm run typecheck`, `npm run lint`, `npm run test`, and `npm run build` pass.
- Docs are updated in the same change.
