# TESTING STRATEGY

## 1. Goals
- Prove financial correctness, tenant isolation, security, and workflow integrity.
- Prevent regressions in money movement, ledger, RBAC, and approvals.

## 2. Test levels (PROPOSED DESIGN)

| Level | Scope | Tools (proposed) |
|---|---|---|
| Unit | Domain rules, calculators, validators | JUnit 5, Mockito |
| Integration | DB/repos/transactions/RLS/Flyway | Spring Boot Test, Testcontainers (Postgres/Redis) |
| API/contract | REST contracts, authz, idempotency | MockMvc/WebTestClient, OpenAPI validation |
| E2E | Critical user journeys across portals | Playwright |
| Security | SAST/SCA/DAST/secrets | CI scanners, ZAP/burp-like (approved) |
| Performance | Load/stress/soak | k6/Gatling |
| DR/ops | Backup restore, failover | Runbooks + drills |

## 3. Critical test suites (must-pass)

### 3.1 Financial correctness
- Balanced journal posting (debits=credits).
- Posted journal immutability (update/delete blocked).
- Reversal creates linked compensating entry; original unchanged.
- Idempotency: same key+payload returns same result; different payload conflicts.
- No duplicate payment on retry/concurrency.
- Available/ledger balance correctness with holds/liens.
- Interest/fee/tax golden-vector tests.

### 3.2 Tenant isolation
- Cross-tenant read/write denied at service and DB/RLS layers.
- Tenant A token cannot access Tenant B resources.
- Cache keys include tenant scope.
- Reports/exports never mix tenants.

### 3.3 RBAC/approval
- Deny-by-default permission checks.
- Branch scoping enforced.
- Maker cannot approve own restricted action.
- Approval matrix routing by amount/department/branch.

### 3.4 Account numbering
- Concurrent generation unique.
- Series exhaustion handled safely.
- Format versioning works; existing numbers unchanged.

### 3.5 Security
- Auth/MFA/session timeout/revocation.
- Rate limiting/lockout.
- Input validation, CSRF, SSRF/upload checks.
- Audit event emitted for sensitive actions.

## 4. Test data
- Synthetic data only (CONFIRMED). No production PII in dev/test.
- Deterministic fixtures for ledger golden tests.
- Masked/anonymized staging data only with approval.

## 5. CI quality gates (PROPOSED DESIGN)
- Unit + integration tests pass.
- Migration test on clean DB.
- OpenAPI contract check.
- SAST/SCA/secrets scan; no unresolved criticals.
- Coverage threshold on critical modules (ledger, auth, numbering, workflow) — target set in Phase 1.

## 6. Performance targets (initial, PROPOSED)
- Define per-tier TPS/latency; baseline in Phase 12.
- Posting path load test with concurrency and idempotency conflicts.
- EOD job volume test.

## 7. UAT & sign-off
- Bank SME UAT for workflows/products.
- Compliance review for audit/reporting/KYC flows.
- Security sign-off before production.