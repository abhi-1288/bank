# DECISIONS, ASSUMPTIONS & OPEN ITEMS

> Label every item. No assumption is treated as fact.

## 1. Confirmed requirements (from master prompt)

| ID | Decision | Label |
|---|---|---|
| C-001 | Multi-bank (multi-tenant) platform | CONFIRMED REQUIREMENT |
| C-002 | Jurisdiction: India | CONFIRMED REQUIREMENT |
| C-003 | Modular monolith initially | CONFIRMED REQUIREMENT |
| C-004 | Four apps: Head Office, Branch, Customer Web/Mobile-friendly, Platform Admin | CONFIRMED REQUIREMENT |
| C-005 | Production-grade objective | CONFIRMED REQUIREMENT |
| C-006 | PostgreSQL core DB; local Windows dev; prod self-hosted/Neon/Supabase/approved | CONFIRMED REQUIREMENT |
| C-007 | Backend Java + Spring Boot; Frontend Next.js + React + TypeScript | CONFIRMED REQUIREMENT |
| C-008 | Flyway migrations; Redis cache; Docker, K8s where justified | CONFIRMED REQUIREMENT |
| C-009 | Strict tenant isolation; tenant-owned identity/config/data per bank | CONFIRMED REQUIREMENT |
| C-010 | Two deployment models: shared PG with strong isolation; dedicated PG per bank | CONFIRMED REQUIREMENT |
| C-011 | Customer identity separate from account identity; unique Customer ID | CONFIRMED REQUIREMENT |
| C-012 | Account numbers VARCHAR, configurable generator, concurrency-safe, versioned | CONFIRMED REQUIREMENT |
| C-013 | Double-entry ledger; immutable posted entries; reversals only; idempotency; NUMERIC money | CONFIRMED REQUIREMENT |
| C-014 | RBAC + ABAC where needed; designation != permissions | CONFIRMED REQUIREMENT |
| C-015 | Maker-checker / configurable approval workflows; no self-approval for restricted actions | CONFIRMED REQUIREMENT |
| C-016 | Platform admins have no automatic access to tenant customer financial information | CONFIRMED REQUIREMENT |
| C-017 | Security controls incl. Argon2id, MFA, OAuth2/OIDC where appropriate, TLS, audit, encryption, fraud monitoring | CONFIRMED REQUIREMENT |
| C-018 | FingerprintJS optional risk signal only; not biometric/MFA replacement | CONFIRMED REQUIREMENT |
| C-019 | AI advisory only; no autonomous payment/regulated decision override | CONFIRMED REQUIREMENT |
| C-020 | Planning/documentation only now; no code/DB/migrations/deploy | CONFIRMED REQUIREMENT |

## 2. Proposed design decisions (need approval)

| ID | Proposal | Rationale | Label |
|---|---|---|---|
| P-001 | Tenant isolation: shared DB uses `tenant_id` column + PostgreSQL RLS + app-enforced tenant context; dedicated DB uses same schema without cross-tenant rows | Same code/migrations; defense in depth | PROPOSED DESIGN |
| P-002 | Schema style: single `banking` schema with tenant_id on tenant tables; platform tables in `platform` schema | Simple Flyway management; clear ownership | PROPOSED DESIGN |
| P-003 | IDs: UUID v7/ULID-like time-sortable IDs for internal PKs; business identifiers (Customer ID, Account No, Employee ID) as unique VARCHARs | Avoids enumeration; supports distributed-safe generation | PROPOSED DESIGN |
| P-004 | Money: `NUMERIC(20,4)` for amounts, `NUMERIC(20,6)` for rates; store currency code (`INR` default); Java `BigDecimal` only | Precision for interest/FX; no float | PROPOSED DESIGN |
| P-005 | Ledger model: `gl_accounts`, `journal_entries`, `journal_lines`, `ledger_balances` (materialized/projection) + account sub-ledger views | Supports reporting and fast balance reads with auditable source | PROPOSED DESIGN |
| P-006 | Eventing: transactional outbox table for notifications/integration/audit fan-out | Reliable side effects without distributed tx | PROPOSED DESIGN |
| P-007 | Auth: Spring Authorization Server / OIDC-capable service for staff+customer; short-lived access tokens, rotating refresh tokens; MFA for privileged/customer risky actions | Standard, auditable | PROPOSED DESIGN |
| P-008 | API style: versioned REST (`/api/v1`), JSON, RFC7807 errors, idempotency key header for money actions | Predictable for web/mobile/internal clients | PROPOSED DESIGN |
| P-009 | Document storage: S3-compatible private object storage (MinIO local, AWS S3/approved in prod); pre-signed short TTL URLs after authz | Keeps PII docs out of DB/public web | PROPOSED DESIGN |
| P-010 | Account number format: `{branch_prefix}{product_code}{sequence}{check_digit_optional}` all configurable per tenant/version | Meets "configurable" requirement; safe default | PROPOSED DESIGN |
| P-011 | Customer search: exact match on Customer ID / (IFSC+account number) / registered mobile (masked) / email (authorized roles only), with audit | Supports required cases; limits abuse | PROPOSED DESIGN |
| P-012 | Frontend: 4 Next.js apps (or 4 zones) sharing a design-token/component package | Distinct workflows, shared design system | PROPOSED DESIGN |
| P-013 | Deployment default: Docker Compose for dev/test; Kubernetes for production where justified; same container images | Environment parity | PROPOSED DESIGN |
| P-014 | CQRS-lite: command services for writes, read models/materialized views for dashboards/reports; no separate event-sourced write store initially | Performance without premature complexity | PROPOSED DESIGN |
| P-015 | All times stored UTC (`timestamptz`); business-day handled by tenant banking calendar | Correct audit/settlement | PROPOSED DESIGN |

## 3. Assumptions

| ID | Assumption | Impact if wrong | Label |
|---|---|---|---|
| A-001 | Initial currency is INR only; multi-currency is a later extension. | FX/ledger changes | ASSUMPTION |
| A-002 | Participating banks provide/approve product rules, rates, limits, and regulatory scope. | Rework in product config | ASSUMPTION |
| A-003 | SMS/email/KYC/payment providers will be contracted by bank/operator. | Integration delays | ASSUMPTION |
| A-004 | Mobile "app" is mobile-friendly responsive web first; native apps later (or wrapper) unless specified. | UX/delivery change | ASSUMPTION |
| A-005 | NEFT/RTGS/IMPS/UPI are accessed via sponsoring bank/payment aggregator/authorized APIs, not direct membership. | Architecture/integration change | ASSUMPTION |
| A-006 | Customer portal supports retail customers first; corporate users are phase-gated. | Scope change | ASSUMPTION |
| A-007 | English/Hindi UI; backend/messages UTF-8; Hindi content provided/verified by bank. | i18n effort | ASSUMPTION |
| A-008 | One branch belongs to one bank; employees have one primary branch assignment at a time (history tracked). | Data model change | ASSUMPTION |

## 4. Open decisions (must be resolved before/ during implementation)

| ID | Open decision | Needed by | Owner |
|---|---|---|---|
| O-001 | Final tenant model for bank groups/subsidiaries (tenant per legal entity?) | Phase 1 | Product/Architecture |
| O-002 | Shared-schema RLS vs schema-per-tenant vs DB-per-tenant operational default for production | Phase 1 | Architecture/DBA/Security |
| O-003 | Auth provider: self-hosted Spring Authorization Server vs managed IdP (Keycloak/approved) | Phase 2 | Security/Architecture |
| O-004 | Customer identity verification partners (CKYC, PAN, Aadhaar eKYC/Offline KYC mode) and permitted data flows | Phase 4 | Compliance/Legal/Bank |
| O-005 | Payment rail partners and settlement model (sponsor bank/PA/PPI/IMPS/UPI) | Phase 6/10 | Bank/Integrations/Legal |
| O-006 | Card issuance processor and PCI scope boundary | Phase 8 | Bank/Integrations/Security |
| O-007 | FASTag issuer/NETC partner model | Phase 10 | Bank/Integrations |
| O-008 | Document storage provider (MinIO/S3/Azure Blob/GCS equivalent) and KMS | Phase 1/4 | Infra/Security |
| O-009 | SMS/email/push providers (India DLT compliance for SMS) | Phase 4 | Ops/Integrations |
| O-010 | Sanctions/PEP screening provider and update cadence | Phase 4/11 | Compliance |
| O-011 | Reporting formats required by participating bank/regulator (exact returns) | Phase 11 | Compliance/Bank |
| O-012 | Data residency/DR region and RPO/RTO targets per bank tier | Phase 1/12 | Bank/Infra |
| O-013 | Whether to support native mobile apps in v1 or responsive web only | Phase 9 | Product |
| O-014 | Maker-checker default matrix per product/action (bank-configurable baseline) | Phase 3 | Bank Ops/Compliance |
| O-015 | Session absolute timeout values per app (employee/customer/admin) | Phase 2 | Security/Bank |
| O-016 | Redis HA mode (standalone/sentinel/cluster/managed) | Phase 1 | Infra |
| O-017 | Observability stack (OpenTelemetry + Prometheus/Grafana/Loki/ELK/managed) | Phase 1 | Infra/SRE |
| O-018 | Availability target (e.g., 99.9%+) and maintenance window policy | Phase 12 | Bank/Infra |

## 5. External dependencies

| ID | Dependency | Label |
|---|---|---|
| E-001 | Participating bank legal/compliance approval for policies, products, KYC, reporting | EXTERNAL DEPENDENCY |
| E-002 | NPCI/sponsor-bank/PA integrations for UPI/IMPS/card rails as applicable | EXTERNAL DEPENDENCY |
| E-003 | NEFT/RTGS connectivity via bank's CBS/treasury/payment systems or sponsor arrangements | EXTERNAL DEPENDENCY |
| E-004 | KYC/identity verification services (PAN/CKYC/Aadhaar permitted flows) | EXTERNAL DEPENDENCY |
| E-005 | Card issuer/processor, PIN services, tokenization per network rules | EXTERNAL DEPENDENCY |
| E-006 | FASTag/NETC partner | EXTERNAL DEPENDENCY |
| E-007 | SMS DLT registration/templates, email provider, push provider | EXTERNAL DEPENDENCY |
| E-008 | Credit bureau, sanctions/PEP, fraud intelligence feeds | EXTERNAL DEPENDENCY |
| E-009 | Object storage/KMS/HSM (as required) provider | EXTERNAL DEPENDENCY |
| E-010 | CERT-In/reporting/regulatory portal processes per applicable rules | EXTERNAL DEPENDENCY |