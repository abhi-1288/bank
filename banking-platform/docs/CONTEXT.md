# CONTEXT — BANK APP

## 1. Purpose
BANK APP is a **production-grade, multi-tenant banking platform** for regulated financial institutions operating in **India** (`CONFIRMED REQUIREMENT`). The platform provides core banking operations, branch/head-office administration, customer digital banking, and platform operations under strict security, compliance, and financial-integrity controls.

This document captures business context and boundaries; implementation status is tracked in `TASKS.md` and `CHANGELOG.md`.

## 2. Problem statement
Small-to-mid and growing banks need a modern, secure, configurable core platform that can:
- run multiple independent banks on shared or dedicated infrastructure (`CONFIRMED REQUIREMENT`);
- support branch and head-office operations with auditable approvals;
- provide customers a modern mobile-first banking experience;
- maintain ledger-grade financial correctness and regulatory readiness;
- integrate with Indian payment/identity ecosystems through authorized partners (`EXTERNAL DEPENDENCY`).

## 3. Stakeholders

| Stakeholder | Interest / responsibility |
|---|---|
| Participating bank (tenant) | Owns customers, products, policies, approvals, compliance obligations |
| Bank Head Office users | Configure bank, branches, products, staff, limits, reports |
| Branch staff | Serve customers, process operations, cash, KYC, service requests |
| End customers (retail/corporate) | Accounts, payments, cards, deposits, loans, service requests |
| Platform operator (SaaS operator) | Tenant provisioning, platform health, infra/support (no default customer-financial access) |
| Compliance/audit/risk officers | Controls, evidence, reporting, audits |
| External partners | KYC, payments (NPCI/UPI/IMPS/NEFT/RTGS rails via sponsor/bank), card processor, SMS/email, FASTag, credit bureau (`EXTERNAL DEPENDENCY`) |
| Regulators | RBI/NPCI/CERT-In/DPDP/other applicable oversight (`EXTERNAL DEPENDENCY` for applicability) |

## 4. In-scope applications (CONFIRMED REQUIREMENT)
1. **Head Office Portal** — bank-wide admin/config/reporting/risk/compliance.
2. **Branch Portal** — front office, teller, branch ops, customer servicing.
3. **Customer Banking Portal** — mobile-first web/mobile-friendly digital banking.
4. **Bank Admin Portal** — bank-level product/config administration (`/bank-admin`).
5. **Platform Administration Portal** — tenant provisioning/config/ops/support; no automatic access to tenant customer financial data.

## 5. Business boundaries
- BANK APP is the **system of record** for tenant configuration, customer profiles (as captured), accounts, internal ledger, approvals, audit, and operational workflows (`PROPOSED DESIGN`).
- External rails (UPI/IMPS/NEFT/RTGS/card networks/FASTag/KYC bureaus) are **systems of execution/verification** accessed via authorized integrations; the platform stores authoritative internal state and reconciliation records (`CONFIRMED REQUIREMENT` / `EXTERNAL DEPENDENCY`).
- Regulatory "compliance" is a **workstream with evidence**; no claim of compliance without validation by participating bank and qualified professionals (`CONFIRMED REQUIREMENT`).

## 6. Key constraints
- Jurisdiction: India (`CONFIRMED REQUIREMENT`).
- Core DB: PostgreSQL; money as `NUMERIC`; account numbers as `VARCHAR` (`CONFIRMED REQUIREMENT`).
- Multi-tenant with strict isolation; shared-infra and dedicated-DB deployment models (`CONFIRMED REQUIREMENT`).
- Modular monolith initially; Containers/Kubernetes are future deployment targets; no container artifacts in Phase 1.
- No Firestore as core financial ledger (`CONFIRMED REQUIREMENT`).
- Immutable posted financial records; corrections by reversal (`CONFIRMED REQUIREMENT`).
- AI advisory only (`CONFIRMED REQUIREMENT`).

## 7. Assumptions (explicit)
- `ASSUMPTION`: Initial launch targets retail + basic business banking for Indian banks; full-spectrum capabilities (trade finance, treasury markets, forex dealing room) are phased and may require separate licenses/partners.
- `ASSUMPTION`: The platform operator is a technology provider; each participating bank remains the regulated entity responsible for banking licenses, regulatory filings, and customer relationships.
- `ASSUMPTION`: A single tenant represents one regulated bank/legal entity; group-bank structures need explicit tenant modeling (OPEN DECISION).
- `ASSUMPTION`: English is default UI language; Hindi is phased in with i18n foundation from day 1.

## 8. Out of scope for initial build (unless separately contracted)
- Core switch replacement for card networks / direct NPCI membership (bank/processor dependent) (`EXTERNAL DEPENDENCY`).
- Real-time market trading, wealth advisory requiring separate registrations (`EXTERNAL DEPENDENCY`).
- Building proprietary UPI/AEPS switch; use authorized partners.
- Physical hardware (ATMs, POS, cash recyclers) drivers beyond integration interfaces.

## 9. Success criteria (current)
- Complete, internally consistent documentation set in `banking-platform/docs/`.
- All ambiguities labeled (confirmed/proposed/assumption/open/external).
- Implementation-ready specs for data model, ledger, tenancy, RBAC, workflows, APIs, security, and delivery phases.
- Explicit risk register and unresolved decisions.