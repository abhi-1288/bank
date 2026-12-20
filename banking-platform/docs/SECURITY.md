# SECURITY ARCHITECTURE

## 1. Security objectives
- Protect tenant isolation and customer/employee identities.
- Preserve financial integrity and non-repudiation.
- Prevent unauthorized access, fraud, and data leakage.
- Meet India-focused regulatory security expectations (workstream; validated by bank/compliance) (`EXTERNAL DEPENDENCY`).

## 2. Threat model (summary)

| Threat | Examples | Primary controls |
|---|---|---|
| Tenant breakout | wrong tenant_id filter, IDOR | tenant context from token, RLS, app guards, tests |
| Account takeover | phishing, credential stuffing | Argon2id, MFA, rate limits, device risk, session revocation |
| Insider abuse | unauthorized transfer/approval | RBAC+ABAC, maker-checker, SoD, audit, no self-approval |
| Payment fraud | duplicate/forged requests | idempotency, signed webhooks, limits, step-up, anomaly rules |
| Data exfiltration | PII/doc leak | encryption, least privilege, masking, private storage, DLP |
| API abuse | brute force, scraping | WAF, rate limiting, authz, pagination caps, monitoring |
| Supply chain | vulnerable deps/images | SCA/SAST/image scan, pinned versions, SBOM |
| Availability attack | DDoS, resource exhaustion | WAF/CDN, autoscale, quotas, circuit breakers |

## 3. Identity and authentication

### 3.1 Principles (CONFIRMED REQUIREMENT)
- Argon2id or approved equivalent for password hashing.
- MFA.
- OAuth2/OIDC where appropriate.
- Secure session management.
- Privileged action re-authentication.

### 3.2 Proposed design
- **IdP model (`OPEN DECISION` O-003):** Spring Authorization Server or approved managed IdP (Keycloak/etc.) with OIDC.
- **Realms/clients:** platform-admin, staff (HO/branch), customer. Separate clients, scopes, policies.
- **Passwords:** Argon2id (memory-hard params tuned per environment), breach-password check, password rotation/reset flows, no plaintext storage/logging.
- **MFA:** TOTP and/or SMS/Email OTP (with DLT/abuse controls) and/or push; recovery codes; mandatory for staff/admin; risk-based/mandatory for sensitive customer actions (`PROPOSED DESIGN`).
- **Tokens:** short-lived access tokens, rotating refresh tokens, audience/scope restricted, revoked on logout/suspicion.
- **Service auth:** mTLS/private network + service credentials from secrets manager; no long-lived shared secrets in code.

## 4. Authorization
- Deny by default.
- RBAC for function access; ABAC for tenant/branch/customer/amount/ownership constraints.
- Platform admins: platform permissions only; no tenant customer financial access unless break-glass (time-bound, approved, MFA, audited).
- Customer access: can only access own customer-linked resources.
- Staff access: tenant-scoped; branch-scoped where applicable.
- SoD: maker != checker for restricted actions.

## 5. Session management (CONFIRMED + PROPOSED)
- Employee session: 15-min inactivity timeout; configurable absolute expiry; revocation; login history.
- Customer session: shorter idle for sensitive pages, configurable absolute expiry; device binding/risk checks.
- Secure cookies: `HttpOnly`, `Secure`, `SameSite=Lax/Strict` as appropriate.
- CSRF protection for cookie-based flows.
- Session/device list with revoke-all capability.
- Concurrent session policy configurable per tenant/app.

## 6. Data protection
- **In transit:** TLS 1.2+ (prefer 1.3) everywhere; HSTS; strong ciphers.
- **At rest:** DB/storage disk encryption; application-level encryption for highly sensitive fields (document refs/tokens/PII as needed) (`PROPOSED DESIGN`).
- **Keys:** KMS/secrets manager; rotation; least privilege; audit key use.
- **PII minimization:** collect only required data; mask in logs/UI; field-level access controls.
- **Documents:** private object storage; server-side authz before pre-signed URL issuance; short TTL; checksum; versioning.

## 7. Application security controls
- Input validation (server-side authoritative), output encoding.
- Parameterized queries / ORM safe APIs; no dynamic SQL concatenation.
- Rate limiting (IP/user/device/tenant), brute-force protection, lockouts with safe recovery.
- Idempotency for money actions.
- Audit logging for auth/admin/financial/data-access events.
- Security headers (CSP, X-Content-Type-Options, frame protection, referrer policy).
- Dependency scanning, SAST, secret scanning, container scanning, IaC scanning in CI.
- Secrets management: no secrets in git; env/secret store injection.

## 8. API security
- OAuth2 bearer tokens for APIs; scopes/permissions checked.
- Tenant resolved from token claims + trusted mapping.
- Request correlation ID; idempotency key for mutating money endpoints.
- Pagination limits; query complexity limits.
- Webhook signature verification + replay window + idempotency.

## 9. Infrastructure security (PROPOSED DESIGN)
- Network segmentation (edge/app/data/ops).
- DB not publicly exposed; private subnets/firewall rules.
- Bastion/admin access with MFA and audit.
- Hardened container images, non-root, read-only FS where possible.
- Patch management and vulnerability SLAs.
- Backup encryption and restore testing.

## 10. Fraud and monitoring (CONFIRMED REQUIREMENT)
- Login anomaly detection (new device, geo anomaly, velocity).
- Transaction risk rules (amount, velocity, beneficiary age, device risk).
- Suspicious activity alerts and case workflow.
- FingerprintJS optional risk signal only (no biometric/MFA replacement).

## 11. Logging and audit
- Security logs: auth events, permission denials, admin actions, config changes.
- Financial audit: immutable posting/reversal/approval records.
- Tamper-evident strategy: append-only storage + hash chaining/signature (`PROPOSED DESIGN`).
- Time sync (NTP) required.

## 12. Secure SDLC (PROPOSED DESIGN)
- Threat modeling per phase.
- Code review for security-sensitive modules.
- Security test cases in CI; pen test before production.
- Vulnerability disclosure/process and incident response runbooks.

## 13. Open decisions
- IdP choice (O-003).
- MFA providers and fallback policy (O-009/O-SEC-001).
- Field-level encryption scope and KMS (O-008).
- WAF/rate-limit product (O-SEC-002).