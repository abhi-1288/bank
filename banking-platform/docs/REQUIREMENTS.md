# REQUIREMENTS — BANK APP

## 1. Document purpose
This document defines the production-grade functional and non-functional requirements for BANK APP. Labels: `CONFIRMED REQUIREMENT`, `PROPOSED DESIGN`, `ASSUMPTION`, `OPEN DECISION`, `EXTERNAL DEPENDENCY`.

## 2. Product scope

### 2.1 Platform model (CONFIRMED REQUIREMENT)
- Multi-bank platform. Each bank is an independent tenant with isolated identity, branches, IFSCs, employees, customers, accounts, ledger, products, roles/permissions, approvals, branding, and regulatory configuration.
- Two deployment models: shared PostgreSQL infrastructure with strong isolation; dedicated PostgreSQL per bank. Same business modules and migrations.

### 2.2 Applications (CONFIRMED REQUIREMENT)
| App | Primary users | Core purpose |
|---|---|---|
| Bank Admin Portal | Bank owner/bank administrators | Bank setup, products, branding, numbering, configuration |
| Head Office Portal | Bank HO admins/managers/risk/compliance/audit | Bank-wide config, oversight, reporting |
| Branch Portal | Branch staff/tellers/ops/managers | Customer servicing and branch operations |
| Customer Banking Portal | Retail (and later corporate) customers | Mobile-first digital banking |
| Platform Administration Portal | Platform operator staff | Tenant provisioning, platform ops/support |

## 3. Functional requirements

### 3.1 Tenant and platform administration
- FR-TP-001 (CONFIRMED): Create/provision bank tenant with unique tenant identifier, legal/profile metadata, default config, admin bootstrap flow.
- FR-TP-002 (CONFIRMED): Configure tenant branding, domains, auth policies, product enablement, approval policies, regulatory settings.
- FR-TP-003 (CONFIRMED): Platform health/operational monitoring, support tooling, subscription/config management where applicable.
- FR-TP-004 (CONFIRMED): Platform admins must not automatically access tenant customer financial information; any break-glass access is explicitly approved, time-bound, audited (`PROPOSED DESIGN`).
- FR-TP-005 (PROPOSED): Tenant lifecycle states: Draft → Provisioning → Active → Suspended → Offboarding → Archived.

### 3.2 Identity, authentication, sessions
- FR-AUTH-001 (CONFIRMED): Secure login for all apps; OAuth2/OIDC where appropriate.
- FR-AUTH-002 (CONFIRMED): MFA; Argon2id or approved equivalent password hashing.
- FR-AUTH-003 (CONFIRMED): Employee session 15-min inactivity timeout, configurable absolute expiry, revocation, login history.
- FR-AUTH-004 (CONFIRMED): Customer device management, security settings, notifications.
- FR-AUTH-005 (PROPOSED): Risk-based step-up auth for sensitive actions (new beneficiary, high-value transfer, profile/KYC change, card/PIN actions).
- FR-AUTH-006 (CONFIRMED): FingerprintJS optional as device/risk signal only; never biometric auth, never MFA replacement.

### 3.3 Head Office Portal
- FR-HO-001 (CONFIRMED): Bank-wide dashboard (deposits, loans, cash, branch KPIs, alerts).
- FR-HO-002 (CONFIRMED): Branch creation/management, IFSC management.
- FR-HO-003 (CONFIRMED): Employee creation/management, promotion/transfer management, branch manager management, department management.
- FR-HO-004 (CONFIRMED): Role/permission management; bank-wide and scoped roles.
- FR-HO-005 (CONFIRMED): Product configuration, interest rates, transaction limits, approval workflow configuration.
- FR-HO-006 (CONFIRMED): Bank-wide financial/regulatory/risk/compliance/audit management and reports.
- FR-HO-007 (CONFIRMED): Branch performance, cash/liquidity monitoring.
- FR-HO-008 (CONFIRMED): Bank circulars/announcements.
- FR-HO-009 (PROPOSED): Config versioning and effective dates for rates/limits/products/workflows.

### 3.4 Branch Portal
- FR-BR-001 (CONFIRMED): Branch dashboard, day open/close status, cash position, pending approvals.
- FR-BR-002 (CONFIRMED): Customer search by tenant+IFSC+account number; by Customer ID; other authorized methods.
- FR-BR-003 (CONFIRMED): Customer registration, KYC verification, photo/signature capture.
- FR-BR-004 (CONFIRMED): Account opening (savings/current/FD/RD), loans, card requests, cheque book, DD.
- FR-BR-005 (CONFIRMED): Cash deposits/withdrawals, teller operations, cash vault management.
- FR-BR-006 (CONFIRMED): Service requests, transaction processing, approvals, reconciliation, reports/statements.
- FR-BR-007 (CONFIRMED): Employee management within authorized scope.
- FR-BR-008 (PROPOSED): Branch-scoped access enforced by ABAC (user can only act on assigned branch unless HO override permission).

### 3.5 Customer Banking Portal
- FR-CU-001 (CONFIRMED): Secure login, profile, Customer ID, multiple accounts, balances, transaction history, date-range search.
- FR-CU-002 (CONFIRMED): PDF/email statements.
- FR-CU-003 (CONFIRMED): Beneficiary management; fund transfers; NEFT/RTGS/IMPS via authorized integrations; UPI.
- FR-CU-004 (CONFIRMED): Card requests/block/unblock, Green PIN via authorized infra.
- FR-CU-005 (CONFIRMED): FD/RD creation, loan applications, loan repayment tracking.
- FR-CU-006 (CONFIRMED): Cheque book, stop cheque, DD requests; FASTag management.
- FR-CU-007 (CONFIRMED): Nominee/profile/KYC updates, complaints/disputes, notifications, standing instructions, device/security settings, support.
- FR-CU-008 (PROPOSED): Transaction limits, cooling periods for new beneficiaries, OTP/step-up for sensitive actions.

### 3.6 Customer & account management
- FR-CA-001 (CONFIRMED): Unique Customer ID per tenant; customer can own multiple products.
- FR-CA-002 (CONFIRMED): Customer identity separate from account identity.
- FR-CA-003 (CONFIRMED): Search by bank/tenant+IFSC+account number resolves bank, branch, account, Customer ID, and authorized linked products.
- FR-CA-004 (CONFIRMED): Configurable account-number engine; bank/branch/product specific; sequence locking; concurrency-safe; versioned.
- FR-CA-005 (CONFIRMED): Account numbers stored as VARCHAR; no product inference from number.
- FR-CA-006 (PROPOSED): Account states: Pending KYC/Approval → Active → Dormant → Frozen (debit/credit/total) → Lien-marked → Closed.

### 3.7 Employee management
- FR-EM-001 (CONFIRMED): Employee has employee ID, username, email, mobile, password credentials, department, designation, role, permissions, branch assignment, status, joining date, transfer history, bank signature serial number.
- FR-EM-002 (CONFIRMED): HO controls creation policies, role creation, promotion approval, branch assignment, transfer policies, suspension/termination.
- FR-EM-003 (CONFIRMED): Branch manager can request promotion/transfer, accept/reject incoming transfers with reasons, manage authorized branch employees.
- FR-EM-004 (CONFIRMED): Complete employee history.
- FR-EM-005 (PROPOSED): Statuses: Invited/Active/Suspended/OnLeave/Transferred/Terminated/Retired.

### 3.8 Approval workflow
- FR-WF-001 (CONFIRMED): Reusable workflow engine; maker-checker, single/multi-level, amount/department/branch/HO based, rejection/resubmission, delegation, escalation, history, SLA, notifications.
- FR-WF-002 (CONFIRMED): Used for account opening, KYC, FD/RD, loans, cards, cheque books, DDs, employee promotions/transfers, account closures, high-value txns, sensitive profile changes.
- FR-WF-003 (CONFIRMED): No self-approval for restricted financial/administrative action.

### 3.9 Financial ledger & transactions
- FR-LD-001 (CONFIRMED): Double-entry accounting; GL, customer sub-ledgers, journal entries/lines, transaction engine, interest/fees/tax, reconciliation, settlement, refunds, reversals, suspense accounts, financial reporting.
- FR-LD-002 (CONFIRMED): Never directly edit/delete posted ledger entries; reversals only; DB transactions; idempotency keys; transaction references; available/ledger balances; holds/liens; NUMERIC money; prevent duplicate payments; balanced debits/credits; immutable tamper-evident financial audit records.
- FR-LD-003 (PROPOSED): Posting model supports PENDING/CLEARED/REVERSED/FAILED states at transaction level; journal entry is immutable once POSTED.

### 3.10 Products & services
- FR-PR-001 (CONFIRMED): Deposits: savings/current/FD/RD/sweep-in/joint/minor/senior citizen/nominee/maturity instructions.
- FR-PR-002 (CONFIRMED): Cards: debit/ATM/credit, issuance/replacement/renewal/block/PIN/limits/international controls/disputes.
- FR-PR-003 (CONFIRMED): Loans: personal/home/car/gold/FD-backed/education/business/agri/LAP; EMI, schedules, foreclosure, overdue, NPA.
- FR-PR-004 (CONFIRMED): Cheque books/clearing/stop cheque; DD; bank guarantees; LCs; PO management (separate module); FASTag; UPI; NEFT; RTGS; IMPS.
- FR-PR-005 (CONFIRMED): All external payment services via authorized integrations.

### 3.11 Additional scope
- FR-AD-001 (CONFIRMED): Beneficiaries, disputes, refunds, freeze/unfreeze, debit/credit freeze, lien, SI/auto payments, nominee, deceased/claim settlement, corporate banking/business accounts/multiple signatories/bulk salary/vendor payments, lockers, pension, forex/international, insurance/MF distribution, day open/close, cash vault, teller reconciliation, employee attendance/tasks, branch inspection, dormant accounts, unclaimed deposits, suspense management, regulatory reporting, fraud case management, customer device management, multilingual (English/Hindi).
- FR-AD-002 (CONFIRMED): Mark features requiring additional licenses/third-party integrations (see PRODUCT_CATALOG/INTEGRATIONS/COMPLIANCE).

## 4. Non-functional requirements

### 4.1 Security & privacy
- NFR-SEC-001 (CONFIRMED): Argon2id (or approved equivalent), MFA, OAuth2/OIDC where appropriate, secure sessions, HTTPS/TLS, secure cookies, CSRF, rate limiting, login attempt monitoring, device management, audit logging, encryption at rest/in transit, secrets management, fraud detection, suspicious activity monitoring, DB access controls, tenant isolation, privileged action re-auth.
- NFR-SEC-002 (PROPOSED): Least privilege, deny-by-default authorization, secrets never in code/logs, PII masking in logs.
- NFR-SEC-003 (PROPOSED): CIS-hardening baseline for containers/OS; dependency scanning/SAST/DAST in CI.

### 4.2 Availability, performance, scalability
- NFR-PERF-001 (PROPOSED): API p95 < 300ms for read operations, < 800ms for standard writes (excluding external rail latency) under target load; define SLOs per tenant tier (`OPEN DECISION`).
- NFR-HA-001 (PROPOSED): RPO/RTO defined per bank tier; PITR enabled in production.
- NFR-SCALE-001 (PROPOSED): Stateless app tier, horizontal scaling, partition-ready large tables (journal/audit/events).

### 4.3 Data integrity & auditability
- NFR-DATA-001 (CONFIRMED): Posted financial records immutable; no deletes; reversals only; tamper-evident audit.
- NFR-DATA-002 (CONFIRMED): NUMERIC for money; VARCHAR for account numbers.
- NFR-DATA-003 (PROPOSED): All tenant-owned tables include `tenant_id`, `created_at`, `created_by`, `updated_at`, `updated_by`, `version` (optimistic lock) where mutable.

### 4.4 Usability & accessibility
- NFR-UX-001 (CONFIRMED): Modern, premium, responsive enterprise UI; mobile-first customer portal; light/dark; accessible; consistent design system; distinct app workflows.
- NFR-UX-002 (PROPOSED): WCAG 2.2 AA target for customer and staff portals; keyboard navigation; screen-reader labels; contrast compliance.

### 4.5 Observability & operations
- NFR-OPS-001 (PROPOSED): Structured logs, metrics, traces; correlation IDs; audit/event IDs; alerting; runbooks.
- NFR-OPS-002 (PROPOSED): Idempotent background jobs; dead-letter handling; reconciliation reports.

## 5. Missing requirements identified (must be added to backlog)

| ID | Missing requirement | Why needed | Label |
|---|---|---|---|
| MR-001 | Tenant onboarding/KYC-of-bank and contract lifecycle | SaaS/operator control | PROPOSED DESIGN |
| MR-002 | Data retention & archival policy per record class | DPDP/compliance/storage | PROPOSED DESIGN |
| MR-003 | Consent management (notifications, data sharing, DPDP) | Legal/privacy | PROPOSED DESIGN |
| MR-004 | Customer communication preferences & DLT template governance | SMS compliance | PROPOSED DESIGN |
| MR-005 | Break-glass/emergency access procedure | Ops/security | PROPOSED DESIGN |
| MR-006 | Maker-checker policy for master-data changes (rates/limits) | Fraud/control | PROPOSED DESIGN |
| MR-007 | Cutoff/holiday calendar per tenant | Settlement/EOD correctness | PROPOSED DESIGN |
| MR-008 | Chargeback/dispute evidence pack & SLA timers | Operations | PROPOSED DESIGN |
| MR-009 | Reconciliation (internal GL vs sub-ledger vs external rails) | Financial integrity | PROPOSED DESIGN |
| MR-010 | API versioning/deprecation policy | Maintainability | PROPOSED DESIGN |
| MR-011 | Data migration/import tooling for onboarding banks | Adoption | PROPOSED DESIGN |
| MR-012 | Accessibility/localization QA process | UX/compliance | PROPOSED DESIGN |
| MR-013 | Secrets/key rotation and certificate renewal runbooks | Security | PROPOSED DESIGN |
| MR-014 | Test data management/synthetic data policy | Privacy/testing | CONFIRMED REQUIREMENT (synthetic only stated) + PROPOSED |
| MR-015 | Business continuity/DR drills schedule | Resilience | PROPOSED DESIGN |
| MR-016 | Sanctions/PEP screening workflow and case mgmt | AML | PROPOSED DESIGN |
| MR-017 | Rate-limit and anti-abuse policy per channel | Security | PROPOSED DESIGN |
| MR-018 | Statement generation/storage integrity (hash/signature) | Customer trust/audit | PROPOSED DESIGN |

## 6. Documented assumptions

| Ambiguity | Resolution | Label |
|---|---|---|
| "Mobile app" vs "web/mobile-friendly portal" | Deliver responsive mobile-first web portal; native apps are future/optional unless decided otherwise | ASSUMPTION (see O-013) |
| "UPI/NEFT/RTGS/IMPS" implementation | BANK APP integrates via authorized bank/PA/sponsor interfaces; does not become direct rail operator | PROPOSED DESIGN / EXTERNAL DEPENDENCY |
| "Green PIN" | Implement as request/workflow integrated with authorized card processor; no local PIN storage | PROPOSED DESIGN |
| "FASTag management" | Management/issuance request/service workflows integrated with authorized NETC issuer partner | PROPOSED DESIGN |
| "Firebase not core ledger" | Postgres is system of record; Firebase may be used only for optional non-core services if ever approved (not planned) | PROPOSED DESIGN |
| "Account number format example" | Example is illustrative only; actual format per tenant config and versioned rules | CONFIRMED REQUIREMENT |
| "Employee password credentials" | Passwords are hashed (Argon2id); never stored/retrievable; reset/invite flows required | PROPOSED DESIGN |
| "Customer search other authorized methods" | Limited to role-authorized identifiers (mobile/email/ID doc ref) with masking and audit; no free-text PII scraping | PROPOSED DESIGN |
| "Platform admin no access to tenant financial info" | Default deny; break-glass requires tenant-approved ticket, time-bound role, MFA, full audit | PROPOSED DESIGN |
| "Multi-bank shared infra" | Logical isolation mandatory; physical isolation optional per tier | PROPOSED DESIGN |

## 7. Acceptance criteria for the requirements baseline
- All required docs exist and are non-empty.
- Cross-doc consistency for tenancy, money types, ledger immutability, RBAC, workflows, and account numbering.
- Open decisions/external dependencies/risk register included.
- Phase 1 implementation exists; remaining requirements are tracked in the backlog.