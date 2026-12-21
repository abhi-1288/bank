# TESTING STRATEGY

## 1. Goals
Prove financial correctness, tenant isolation, security, and workflow integrity without using real customer data.

## 2. Current test levels
| Level | Scope | Tooling |
|---|---|---|
| Unit | Domain rules, calculators, validators, RBAC, sessions, password hashing | Vitest (`npm run test`) |
| Integration | PostgreSQL RLS/tenant isolation | Vitest + live PostgreSQL, gated by `RUN_DB_TESTS=1` and `DATABASE_URL` |
| API/contract | Route handlers, authz, OpenAPI document | Direct handler/lib tests plus `/api/v1/openapi`; automated contract checking is future work |
| E2E | Critical user journeys | Not configured; Playwright is a future choice |
| Performance | Load/stress/soak | Not configured in Phase 1 |
| Security | SAST/SCA/DAST/secrets | Manual review today; CI scanners are future work |
| DR/ops | Backup restore, failover | Runbooks/drills are future work |

Current suite: **35 declared Vitest tests across 7 files** — 31 pass by default, 4 PostgreSQL isolation tests are skipped unless `RUN_DB_TESTS=1` and `DATABASE_URL` are set. No Testcontainers, Supertest, JUnit, or Spring Boot Test setup exists.

## 3. Critical test suites
### 3.1 Financial correctness
- Balanced journal posting (debits equal credits).
- Posted journal immutability; reversals only through compensating entries.
- Idempotency: same key/payload returns the same result; different payload conflicts.
- No duplicate payment on retry/concurrency.
- Integer-paise arithmetic with `BigInt` guards; no binary floats.

### 3.2 Tenant isolation
- Tenant A cannot read or write Tenant B rows (RLS + app scope).
- Tenant ID is resolved from the authenticated session, never from request input.
- Platform roles cannot read tenant financial data by default.
- RLS tests require a real PostgreSQL instance and are opt-in.

### 3.3 Auth, RBAC, and controlled onboarding
- Deny by default; permission must be explicitly granted.
- Bank owner signup creates only a bank-owner identity; bank setup follows.
- Bank admins create employees; employees create customers. No public employee/customer/account self-registration.
- 15-minute employee idle timeout; absolute session cap; lockout after repeated failures.
- Maker cannot approve their own request.

### 3.4 Validation and error contracts
- Zod boundary validation for login, tenant, employee, and customer payloads.
- RFC 7807-style problems with `traceId` and `X-Request-Id`.
- Health endpoint reports `degraded` (503) when DB is absent or unreachable.

## 4. Current commands (Windows)
```powershell
npm run test
npm run typecheck
npm run lint
npm run build
```
Optional PostgreSQL isolation tests:
```powershell
$env:RUN_DB_TESTS = "1"
npm run test
Remove-Item Env:RUN_DB_TESTS
```

## 5. Future gates (not yet configured)
- CI build/test/lint pipeline with coverage thresholds.
- API contract validation against `/api/v1/openapi`.
- Playwright E2E for critical journeys.
- SAST/SCA/DAST and secret scanning.
- Load/soak tests, DR drills, and penetration testing.
