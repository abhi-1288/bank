# RISK REGISTER

> Current risk register. Owners are role-based; named owners are still needed for remaining phases. Status: `Open` unless noted.

## Scoring
- **Likelihood / Impact:** Low / Medium / High / Critical.
- **Residual:** expected after mitigation.

| ID | Risk | L | I | Mitigation | Owner | Residual | Status |
|---|---|---:|---:|---|---|---:|---|
| R-001 | Tenant data leakage across banks | Low | Critical | `tenant_id` everywhere; RLS; tenant context in middleware; repository guards; integration tests; no shared caches without tenant key; pen tests | Security/Arch | Low | Open |
| R-002 | Financial imbalance/corrupted balances | Low | Critical | Double-entry DB constraints; balanced journal check; immutable posted rows; reversals only; idempotency; reconciliation jobs; NUMERIC money | Ledger/DB | Low | Open |
| R-003 | Duplicate payment/posting on retry | Medium | Critical | Idempotency keys, unique constraints, request hash, safe retry semantics, outbox pattern | Backend | Low | Open |
| R-004 | Concurrency bug in account numbering/sequence | Medium | High | DB sequence/row lock per (tenant, branch/product, series); unique constraint; retry on contention; tested under load | DB/Backend | Low | Open |
| R-005 | Regulatory non-compliance (RBI/KYC/AML/DPDP/CERT-In/PCI) | Medium | Critical | Compliance workstream, control mapping, legal review, evidence, bank sign-off; no unvalidated claims | Compliance/Legal | Medium | Open |
| R-006 | Unauthorized privileged action (insider/fraud) | Medium | High | RBAC+ABAC, maker-checker, SoD, no self-approval, MFA, privileged re-auth, audit, alerts | Security | Low | Open |
| R-007 | Account takeover / credential stuffing | Medium | High | Argon2id, MFA, rate limits, device risk signals, session controls, breached-password checks, monitoring | Security | Low | Open |
| R-008 | PII/document leakage | Medium | Critical | Private object storage, encryption, short-lived signed URLs, least privilege, DLP/log masking, audit | Security/Platform | Low | Open |
| R-009 | Incorrect interest/fees/tax calculation | Medium | High | Versioned product rules, effective-date configs, golden test vectors, approvals, reconciliation | Product/Ledger | Low | Open |
| R-010 | Integration failures (UPI/IMPS/NEFT/RTGS/KYC) | High | High | Adapter layer, timeouts/retries/circuit breakers, reconciliation, manual fallback, idempotent callbacks | Integrations | Medium | Open |
| R-011 | Migration/availability issue on PostgreSQL | Medium | High | SQL migration runner discipline, backward-compatible migrations, PITR, tested restores, replication/HA plan | DBA/Infra | Low | Open |
| R-012 | Performance degradation at scale | Medium | Medium | Indexing, partitioning plan for large tables, caching, pagination, load tests, SLOs | Arch/DBA | Medium | Open |
| R-013 | Inadequate audit trail | Low | High | Append-only audit events, tamper evidence, immutable financial logs, centralized log retention | Security/Compliance | Low | Open |
| R-014 | Unclear requirements causing rework | High | Medium | This spec, labeled open decisions, phase gates, sign-offs | Product/Arch | Medium | Open |
| R-015 | Vendor lock-in (DB/auth/cloud) | Medium | Medium | Portable PostgreSQL features, abstraction for providers, standard OIDC/S3 APIs, exit plan | Arch | Low | Open |
| R-016 | Business-day/cutoff errors (EOD/BOD/settlement) | Medium | High | Tenant banking calendar, explicit cutoff rules, idempotent EOD jobs, reconciliation | Ops/Ledger | Low | Open |
| R-017 | AI hallucination/unsafe action | Medium | High | AI advisory-only, no payment authority, human review, prompt/output guardrails, audit | AI/Security | Low | Open |
| R-018 | DDoS/abuse on public/customer endpoints | Medium | Medium | WAF/rate limiting, bot controls, CAPTCHA where appropriate, autoscale, runbooks | Infra/Security | Low | Open |
| R-019 | Backup exists but restore fails | Medium | Critical | Scheduled restore drills, PITR tests, checksum verification, documented RTO/RPO | DBA/Infra | Low | Open |
| R-020 | Key/secret compromise | Low | Critical | KMS/secrets manager, rotation, least privilege, no secrets in code, audit, break-glass | Security | Low | Open |
| R-021 | Incorrect tenant routing (wrong bank context) | Low | Critical | Tenant resolved from authenticated context/domain; never trust client-supplied tenant for authorization; tests | Backend/Security | Low | Open |
| R-022 | Dispute/refund mishandling | Medium | High | Case workflow, evidence, ledger-linked adjustments, maker-checker, SLA tracking | Ops/Product | Low | Open |
| R-023 | Insider collusion in approvals/cash | Medium | High | SoD, dual control for cash/vault, limits, random audits, anomaly detection | Bank Ops/Risk | Medium | Open |
| R-024 | Accessibility/legal UX gaps | Medium | Medium | WCAG-oriented design system, keyboard/screen-reader tests, bilingual review | Design/Frontend | Low | Open |

## Open risk-related decisions
- RTO/RPO per tenant tier (`OPEN DECISION` O-012).
- PCI scope boundary for card data (`OPEN DECISION` O-006).
- Regulator-specific reporting catalog (`OPEN DECISION` O-011).