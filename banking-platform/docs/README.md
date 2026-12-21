# BANK APP Documentation Index

> **Status:** Phase 1 foundation and the 5-portal sandbox are implemented in the repository root; remaining roadmap items are tracked in `TASKS.md`.
> **Label convention used across all docs:** `CONFIRMED REQUIREMENT` | `PROPOSED DESIGN` | `ASSUMPTION` | `OPEN DECISION` | `EXTERNAL DEPENDENCY`.

## Recommended reading order

1. **Orientation:** [CONTEXT.md](CONTEXT.md) → [GLOSSARY.md](GLOSSARY.md) → [REQUIREMENTS.md](REQUIREMENTS.md)
2. **Decisions & risk:** [DECISIONS.md](DECISIONS.md) → [RISK_REGISTER.md](RISK_REGISTER.md)
3. **Architecture:** [ARCHITECTURE.md](ARCHITECTURE.md) → [TECH_STACK.md](TECH_STACK.md) → [DESIGN.md](DESIGN.md)
4. **Data & money:** [DATABASE.md](DATABASE.md) → [LEDGER.md](LEDGER.md) → [ACCOUNT_NUMBERING.md](ACCOUNT_NUMBERING.md) → [DATABASE_MIGRATIONS.md](DATABASE_MIGRATIONS.md) / [DATABASE_ENVIRONMENTS.md](DATABASE_ENVIRONMENTS.md) / [DATABASE_PROVIDERS.md](DATABASE_PROVIDERS.md) / [DATABASE_BACKUP.md](DATABASE_BACKUP.md)
5. **Security & access:** [SECURITY.md](SECURITY.md) → [RBAC.md](RBAC.md) → [APPROVAL_WORKFLOW.md](APPROVAL_WORKFLOW.md) → [CUSTOMER_SECURITY.md](CUSTOMER_SECURITY.md) → [AUDIT.md](AUDIT.md) → [DATA_PRIVACY.md](DATA_PRIVACY.md)
6. **Business domains:** [KYC.md](KYC.md) → [BRANCH_MANAGEMENT.md](BRANCH_MANAGEMENT.md) → [PRODUCT_CATALOG.md](PRODUCT_CATALOG.md) → [PRODUCT_CONFIGURATION.md](PRODUCT_CONFIGURATION.md) → [CASH_MANAGEMENT.md](CASH_MANAGEMENT.md) → [DAY_END_OPERATIONS.md](DAY_END_OPERATIONS.md) → [BENEFICIARIES.md](BENEFICIARIES.md) → [STANDING_INSTRUCTIONS.md](STANDING_INSTRUCTIONS.md) → [DISPUTES.md](DISPUTES.md) → [CORPORATE_BANKING.md](CORPORATE_BANKING.md) → [CORPORATE_ACCESS.md](CORPORATE_ACCESS.md)
7. **Integrations & compliance:** [INTEGRATIONS.md](INTEGRATIONS.md) → [COMPLIANCE.md](COMPLIANCE.md) → [REGULATORY_REPORTING.md](REGULATORY_REPORTING.md) → [FRAUD_MANAGEMENT.md](FRAUD_MANAGEMENT.md) → [NOTIFICATIONS.md](NOTIFICATIONS.md)
8. **Delivery & operations:** [API.md](API.md) → [PLAN.md](PLAN.md) → [TASKS.md](TASKS.md) → [TESTING.md](TESTING.md) → [CODING_STANDARDS.md](CODING_STANDARDS.md) → [DEPLOYMENT.md](DEPLOYMENT.md) → [OPERATIONS.md](OPERATIONS.md) → [BACKUP_RECOVERY.md](BACKUP_RECOVERY.md) → [AI_FEATURES.md](AI_FEATURES.md)
9. **Governance:** [PROMPTS.md](PROMPTS.md) → [AGENTS.md](AGENTS.md) → [ERRORS.md](ERRORS.md) → [CHANGELOG.md](CHANGELOG.md)

## Document map

| Document | Purpose |
|---|---|
| [REQUIREMENTS.md](REQUIREMENTS.md) | Functional/non-functional scope, missing requirements, ambiguities resolved |
| [CONTEXT.md](CONTEXT.md) | Business context, stakeholders, constraints, glossary pointers |
| [DECISIONS.md](DECISIONS.md) | Confirmed decisions, proposed designs, assumptions, open decisions, external dependencies |
| [RISK_REGISTER.md](RISK_REGISTER.md) | Risks, mitigations, owners, residual risk |
| [ARCHITECTURE.md](ARCHITECTURE.md) | Modular monolith, tenancy, modules, integrations, deployment topology |
| [TECH_STACK.md](TECH_STACK.md) | Stack choices, versions policy, rationale, alternatives |
| [DESIGN.md](DESIGN.md) | UI/UX system, app-specific layouts, accessibility, states |
| [DATABASE.md](DATABASE.md) | Logical/physical model, tenant strategy, RLS, key tables, constraints |
| [DATABASE_PROVIDERS.md](DATABASE_PROVIDERS.md) | Dev/prod provider options and portability rules |
| [DATABASE_MIGRATIONS.md](DATABASE_MIGRATIONS.md) | SQL migration runner strategy, versioning, rollout/rollback |
| [DATABASE_ENVIRONMENTS.md](DATABASE_ENVIRONMENTS.md) | Dev/test/staging/prod env config & separation |
| [DATABASE_BACKUP.md](DATABASE_BACKUP.md) | Backup, PITR, restore, verification |
| [ACCOUNT_NUMBERING.md](ACCOUNT_NUMBERING.md) | Configurable account-number engine, concurrency, versioning |
| [LEDGER.md](LEDGER.md) | Double-entry model, posting rules, holds, reversals, reconciliation |
| [SECURITY.md](SECURITY.md) | Threat model, controls, authn/z, crypto, hardening |
| [CUSTOMER_SECURITY.md](CUSTOMER_SECURITY.md) | Customer-facing security, devices, sessions, MFA, fraud signals |
| [RBAC.md](RBAC.md) | Roles/permissions model, departments/designations, SoD |
| [APPROVAL_WORKFLOW.md](APPROVAL_WORKFLOW.md) | Maker-checker/workflow engine, SLAs, escalation |
| [KYC.md](KYC.md) | KYC/AML lifecycle, documents, verification, refresh |
| [COMPLIANCE.md](COMPLIANCE.md) | India regulatory workstream, controls mapping, evidence |
| [REGULATORY_REPORTING.md](REGULATORY_REPORTING.md) | Reporting catalog approach, data lineage, submission controls |
| [AUDIT.md](AUDIT.md) | Audit logging, tamper evidence, retention, access |
| [DATA_PRIVACY.md](DATA_PRIVACY.md) | DPDP-aligned data handling, consent, rights, minimization |
| [API.md](API.md) | API conventions, auth, idempotency, key endpoints/contracts |
| [PRODUCT_CATALOG.md](PRODUCT_CATALOG.md) | Deposit/card/loan/service product scope and rules |
| [PRODUCT_CONFIGURATION.md](PRODUCT_CONFIGURATION.md) | Tenant/bank product config, rates, limits, versioning |
| [BRANCH_MANAGEMENT.md](BRANCH_MANAGEMENT.md) | Branch lifecycle, IFSC, staff, operations |
| [CASH_MANAGEMENT.md](CASH_MANAGEMENT.md) | Vault/teller cash, denominations, limits, reconciliation |
| [DAY_END_OPERATIONS.md](DAY_END_OPERATIONS.md) | Branch day open/close, EOD/BOD, cutoffs |
| [BENEFICIARIES.md](BENEFICIARIES.md) | Beneficiary lifecycle, cooling, limits |
| [STANDING_INSTRUCTIONS.md](STANDING_INSTRUCTIONS.md) | SI/mandate scheduling, retries, failure handling |
| [DISPUTES.md](DISPUTES.md) | Complaints/disputes/chargebacks/refunds |
| [CORPORATE_BANKING.md](CORPORATE_BANKING.md) | Corporate accounts, bulk payments, approvals |
| [CORPORATE_ACCESS.md](CORPORATE_ACCESS.md) | Maker/checker/admin corporate user access & signatories |
| [FRAUD_MANAGEMENT.md](FRAUD_MANAGEMENT.md) | Fraud signals, cases, holds, SAR/STR workflow hooks |
| [NOTIFICATIONS.md](NOTIFICATIONS.md) | Templates, channels, preferences, audit |
| [INTEGRATIONS.md](INTEGRATIONS.md) | External integration patterns and partner dependencies |
| [AI_FEATURES.md](AI_FEATURES.md) | Optional AI modules, guardrails, human review |
| [OPERATIONS.md](OPERATIONS.md) | Runbooks, monitoring, SLOs, incident/support |
| [BACKUP_RECOVERY.md](BACKUP_RECOVERY.md) | Operational backup/restore & DR procedures |
| [TESTING.md](TESTING.md) | Test strategy, security/perf/financial correctness |
| [CODING_STANDARDS.md](CODING_STANDARDS.md) | Engineering standards for the current Next.js/TypeScript codebase |
| [DEPLOYMENT.md](DEPLOYMENT.md) | Local setup today; Docker/K8s and CI/CD are future targets |
| [PLAN.md](PLAN.md) | Phased roadmap, gates, dependencies |
| [TASKS.md](TASKS.md) | Detailed phase tasks and acceptance criteria |
| [PROMPTS.md](PROMPTS.md) | Prompt/agent usage rules for future work |
| [AGENTS.md](AGENTS.md) | Agent working rules for this repo |
| [ERRORS.md](ERRORS.md) | Known gaps/errors to avoid; validation checklist |
| [CHANGELOG.md](CHANGELOG.md) | Documentation change log |
| [GLOSSARY.md](GLOSSARY.md) | Banking/platform terminology |

## Consistency rules

- Money = `NUMERIC` in DB, integer paise with `BigInt` guards in the bank engine, validated decimal strings in APIs (never binary float).
- Account numbers = `VARCHAR`, generated, immutable after issue (except controlled migration with audit). Product type is stored explicitly.
- Tenant/bank id is required on all tenant-owned records and enforced at app + DB layers.
- Posted ledger entries are immutable; corrections are reversals/adjusting entries.
- No feature marked "compliant" without validation; regulatory items are tracked as workstream + evidence.