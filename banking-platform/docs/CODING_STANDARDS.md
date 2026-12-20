# CODING STANDARDS (For Future Implementation)

## 1. General
- Keep code modular, readable, and consistent with existing patterns.
- Prefer explicit domain names over abbreviations.
- No secrets in code, logs, tests, or docs.
- All money uses `BigDecimal` in Java and decimal strings in APIs; never float/double.

## 2. Backend (Java/Spring)
- Package by module: `com.bankapp.<module>...`
- Layering: controller -> application service -> domain -> repository.
- Validate inputs at boundary; enforce invariants in domain/service.
- Use constructor injection.
- Transactions explicit for posting/workflow state changes.
- No direct repository cross-module writes; use service interfaces/events.
- Map exceptions to RFC 7807 errors; no internal stack traces to clients.
- Structured logging with correlation/tenant/actor IDs (no PII/secrets).

## 3. Database
- Flyway for all schema changes.
- Every tenant table includes `tenant_id` and RLS policy.
- `NUMERIC` for money, `VARCHAR` for account numbers.
- Add indexes for tenant+lookup columns.
- No destructive migration on financial/audit history.

## 4. Frontend (Next.js/React/TS)
- TypeScript strict mode.
- Server-side authorization checks; never trust client-only gating.
- Shared design system/components; app-specific layouts.
- Form validation + accessible errors.
- No sensitive data in localStorage unless explicitly approved; prefer secure cookies/BFF.

## 5. API
- Versioned `/api/v1`.
- Idempotency for money/critical commands.
- Pagination required for lists.
- Consistent error codes.

## 6. Testing
- Unit tests for domain logic.
- Integration tests with Testcontainers for DB/RLS/ledger.
- E2E for critical flows.
- Security tests for authz/tenant isolation.

## 7. Git/PR (PROPOSED DESIGN)
- Small PRs; linked task/decision.
- Required reviews for security/ledger/migration changes.
- CI must pass before merge.