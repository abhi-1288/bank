# ARCHITECTURE — BANK APP

## 1. Architectural summary (CONFIRMED REQUIREMENT)
BANK APP is a **modular monolith** (initially) serving four applications: Head Office, Branch, Customer, and Platform Admin. It is multi-tenant (multi-bank), India-focused, production-grade, and built on Java/Spring Boot + PostgreSQL + Next.js/React/TypeScript.

## 2. Architecture principles
- **Tenant isolation by default** (C-009): every tenant-owned read/write is scoped by authenticated tenant context.
- **Financial correctness over convenience** (C-013): double-entry, immutable posted records, idempotent commands.
- **Defense in depth**: app authorization + DB constraints + RLS (shared mode) + audit.
- **Modular boundaries**: clear domain modules with internal APIs; extractable later if justified (`PROPOSED DESIGN`).
- **Configuration over hard-coding**: products, numbering, workflows, limits, designations.
- **No silent assumptions**: external/regulatory dependencies explicit.

## 3. System context

```text
[Customer Portal (Next.js)] ----\
[Branch Portal (Next.js)]    ----> [API Gateway / Edge (TLS, WAF, rate limit)] ---> [BANK APP Modular Monolith (Spring Boot)]
[Head Office Portal (Next.js)]--/                 |                                      |        |        |       \
[Platform Admin Portal] --------/                 |                                      |        |        |        \-> [Object Storage (private)]
                                                  |                                      |        |        \-> [Redis]
                                                  |                                      |        \-> [PostgreSQL]
                                                  |                                      \-> [Outbox Worker / Schedulers]
                                                  |
                                                  \-> [External Integrations via adapters: KYC, SMS/Email, UPI/IMPS/NEFT/RTGS rails, Card Processor, FASTag, Credit Bureau, Sanctions]
```

## 4. Module decomposition (modular monolith)

| Module | Responsibility | Key entities |
|---|---|---|
| `platform-tenancy` | Tenant provisioning, tenant config, platform admin ops | tenant, tenant_config, platform_user |
| `identity-access` | Auth, MFA, sessions, devices, OAuth2/OIDC, tokens | user, credential, session, mfa_factor, device |
| `iam-rbac` | Roles, permissions, designations, assignments, SoD rules | role, permission, role_permission, user_role |
| `customer` | Customer master, profiles, contacts, relationships | customer, customer_contact, customer_address |
| `kyc-compliance` | KYC cases, documents, verification, AML screening hooks | kyc_application, kyc_document, screening_case |
| `branch-ops` | Branch, IFSC, cash/vault, day open/close, teller | branch, vault, teller_session, cash_entry |
| `accounts` | Account products, account lifecycle, numbering | account, account_number_series, account_balance |
| `ledger` | GL, journals, postings, holds, reconciliation | gl_account, journal_entry, journal_line, hold |
| `payments-transfers` | Internal transfers, beneficiary payments, rail instructions | payment_instruction, transfer, beneficiary |
| `products` | Product catalog/config/rates/limits | product, product_config, rate_schedule |
| `loans` | Loan applications, schedules, repayment, delinquency/NPA | loan_account, repayment_schedule, delinquency |
| `cards` | Card requests/lifecycle/limits/disputes (metadata, no PAN storage) | card_account, card_request, card_event |
| `services` | Cheque, DD, stop cheque, SI, FASTag, lockers, PO | service_request, standing_instruction |
| `workflow` | Generic approval engine | workflow_definition, workflow_instance, approval_task |
| `notifications` | Templates, delivery, preferences | notification_template, notification_message |
| `audit` | Audit events, tamper evidence, access logs | audit_event, financial_audit_log |
| `reporting` | Operational/regulatory reports, exports | report_job, report_snapshot |
| `integration` | Adapters, webhooks, outbox, partner statuses | external_message, webhook_event, outbox_event |
| `fraud-risk` | Risk signals, cases, alerts, rules | risk_event, fraud_case |

`PROPOSED DESIGN`: packages follow `com.bankapp.<module>.<layer>` with allowed dependency rules (modules call each other via service interfaces/events, not direct table writes across ownership).

## 5. Tenancy architecture

### 5.1 Tenant model (CONFIRMED REQUIREMENT)
- Every bank = tenant with unique immutable `tenant_id` (UUID).
- Tenant-owned tables include `tenant_id` (NOT NULL) and are indexed with tenant-first composite indexes.
- Tenant context is resolved from authenticated token + trusted routing (subdomain/domain mapping) — never from untrusted client payload for authorization (`PROPOSED DESIGN`).

### 5.2 Isolation modes
| Mode | Use | Mechanism |
|---|---|---|
| Shared PostgreSQL (default) | Cost-efficient multi-bank | Same DB/schema, `tenant_id` column, RLS policies, app tenant filter, tenant-scoped cache keys, per-tenant encryption context where applicable |
| Dedicated PostgreSQL | Regulated/large bank needing isolation | Separate DB/instance per tenant, same schema/migrations, tenant registry in platform control plane |

`CONFIRMED REQUIREMENT`: both use same business modules and migration strategy.

### 5.3 PostgreSQL RLS (PROPOSED DESIGN)
- App sets `SET LOCAL app.tenant_id = '<uuid>'` (and role) per transaction via connection interceptor.
- RLS policy: `USING (tenant_id = current_setting('app.tenant_id')::uuid)` for tenant tables.
- Privileged platform migrations use a separate admin role bypassing RLS only for controlled maintenance.
- Defense in depth: app queries still include tenant filters; RLS is backstop.

## 6. Application topology

| App | Audience | Auth | Deployment |
|---|---|---|---|
| Customer Portal | Customers | OIDC (customer realm), MFA/step-up | Next.js web, mobile-first responsive |
| Branch Portal | Branch staff | OIDC (staff realm), MFA mandatory | Next.js web, restricted network options |
| Head Office Portal | HO staff | OIDC (staff realm), MFA mandatory | Next.js web |
| Platform Admin Portal | Platform operators | OIDC (platform realm), strong MFA, device restrictions | Next.js web, admin network controls |

`PROPOSED DESIGN`: separate frontends/apps (or zones) with shared design system package; separate BFF/API client configs; no shared end-user session cookies across app domains.

## 7. Backend architecture (Spring Boot)

```text
Controller/API layer (REST, validation, idempotency, authz)
  -> Application service layer (use cases, transactions, workflow orchestration)
    -> Domain layer (entities, invariants, policies, calculators)
      -> Repository layer (Spring Data/JDBC, tenant-aware)
        -> PostgreSQL
Cross-cutting: security, tenant context, audit, outbox, metrics, tracing, rate limiting
```

### 7.1 Key patterns
- **Command/query separation (lite)** for complex reporting (`P-014`).
- **Transactional outbox** for notifications/integration events.
- **Idempotency** for all money-movement and external side-effect commands.
- **Optimistic locking** (`@Version`) for mutable business records.
- **Pessimistic/row locks** for sequence allocation and balance posting where needed.
- **Domain events** inside transaction boundary; published asynchronously via outbox.

## 8. Data architecture
- PostgreSQL is system of record for ledger/config/core entities (CONFIRMED).
- Redis: sessions/cache/rate-limit counters/short-lived OTP workflow state (not source of financial truth).
- Object storage: KYC docs, photos, signatures, statements, report exports (private, encrypted).
- Search: PostgreSQL indexes/full-text initially; external search optional later (`OPEN DECISION`).

## 9. Integration architecture (EXTERNAL DEPENDENCY)
- Adapter interfaces per integration type (KYC, SMS, email, payment rail, card processor).
- No direct coupling of domain logic to vendor payloads.
- Inbound webhooks: signature verification, idempotency, replay protection, audit.
- Outbound calls: timeout, retry with backoff, circuit breaker, correlation ID.
- Reconciliation jobs for all external financial rails.

## 10. Security architecture summary
See [SECURITY.md](SECURITY.md). Key points: TLS everywhere, OAuth2/OIDC, MFA, RBAC+ABAC, tenant isolation, RLS, encryption, audit, secrets manager, WAF/rate limits.

## 11. Observability
- Structured JSON logs with `tenant_id`, `actor_id`, `correlation_id`, `request_id`.
- Metrics: latency, errors, JVM, DB pool, queue lag, posting failures, reconciliation breaks.
- Traces: OpenTelemetry across API -> DB/external calls.
- Audit logs separate from diagnostic logs.

## 12. Deployment topology (PROPOSED DESIGN)

### Dev (local Windows)
- Docker Compose: PostgreSQL, Redis, MinIO (optional), mailhog/sms mock.
- Spring Boot app + Next.js apps run locally.

### Production
- Containers on Kubernetes (where justified) or Docker on hardened VMs for smaller installs.
- Separate namespaces/VPC segments: edge, apps, data, ops.
- Managed or self-hosted PostgreSQL with HA/PITR; Redis HA.
- Private object storage + KMS.
- CI/CD with environment promotion.

## 13. Key architectural decisions
See [DECISIONS.md](DECISIONS.md). Critical: modular monolith (C-003), Postgres core (C-006), RLS+app isolation (P-001), outbox (P-006), no Firestore ledger (C-006).

## 14. Future evolution (non-binding)
- Extract high-scale modules (notifications, reporting, fraud scoring) if needed.
- Event streaming (Kafka) for analytics/integration at scale (`OPEN DECISION`).
- Native mobile apps using same APIs.