# COMPLIANCE WORKSTREAM (India)

## 1. Status
`PROPOSED DESIGN` / `EXTERNAL DEPENDENCY`. This document defines a compliance workstream and control mapping. **No regulatory compliance is claimed without validation by the participating bank and qualified compliance/legal professionals.**

## 2. Scope
Plan for applicable requirements covering RBI directions/regulations, KYC/AML, NPCI/payment system rules, CERT-In, DPDP, PCI DSS (where applicable), audit/record retention, outsourcing/technology risk, and regulatory reporting.

## 3. Compliance operating model
- **Bank responsibility:** regulated entity, licenses, policies, filings, final approvals.
- **Platform responsibility:** configurable controls, audit evidence, security, data handling, reporting data support.
- **Compliance-by-design:** controls embedded in workflows, ledger, RBAC, audit, retention.

## 4. Control mapping (current workstream)

| Area | Applicable regime (examples) | Platform controls | Evidence | Status |
|---|---|---|---|---|
| KYC/CDD | RBI KYC Master Direction / AML rules as applicable | KYC workflows, document capture, risk rating, screening hooks, maker-checker, audit | KYC case records, docs metadata, approval logs | EXTERNAL DEPENDENCY |
| AML/CFT | PMLA rules, RBI AML guidance as applicable | Screening, alerts, case mgmt, STR/SAR support data, txn monitoring hooks | Case logs, alert disposition, reports | EXTERNAL DEPENDENCY |
| Payments | RBI payment system rules, NPCI procedural guidelines | Authorized integrations, idempotency, reconciliation, dispute handling | Txn logs, recon reports, partner msgs | EXTERNAL DEPENDENCY |
| Data protection | DPDP Act/rules as applicable | Consent/purpose, minimization, access controls, retention, breach process | Consent records, access logs, DPIA notes | EXTERNAL DEPENDENCY |
| Cyber/security | RBI cyber resilience, CERT-In directions as applicable | MFA, logging, incident response, time sync, vuln mgmt, backups | Logs, IR reports, patch records | EXTERNAL DEPENDENCY |
| Cards | PCI DSS where applicable | Tokenization/no PAN storage by default, segmentation, processor integration | PCI scope docs, ASV scans/ROC as applicable | EXTERNAL DEPENDENCY |
| Outsourcing/IT | RBI outsourcing/IT governance as applicable | Vendor due diligence, SLAs, exit plan, audit rights | Contracts, SOC reports, reviews | EXTERNAL DEPENDENCY |
| Records | RBI/bank policy/statute | Retention config, immutable ledger/audit, legal hold | Retention logs, archive evidence | PROPOSED DESIGN |

## 5. Regulatory workstream deliverables
- Compliance requirements register (by bank/product).
- Control-to-feature matrix.
- Policy/config baseline per tenant.
- Evidence catalog (what log/report proves control).
- Regulatory reporting calendar and ownership.
- Incident/breach reporting runbook.
- Vendor/partner due diligence checklist.
- Pre-go-live compliance sign-off package.

## 6. KYC/AML specifics
- Customer risk categorization (Low/Medium/High) — bank policy.
- PEP/sanctions screening at onboarding + periodic.
- Enhanced due diligence for high-risk.
- Transaction monitoring rules and alert disposition.
- Record retention as per applicable law/policy.

## 7. CERT-In / incident readiness (PROPOSED DESIGN)
- Synchronized clocks (NTP).
- Log retention and tamper resistance.
- Incident classification/escalation matrix.
- Preserve evidence (logs, snapshots) per policy.
- Reporting timelines tracked as bank-specific regulatory obligations (`OPEN DECISION`).

## 8. DPDP readiness
See [DATA_PRIVACY.md](DATA_PRIVACY.md). Key: notice/consent, purpose limitation, access controls, retention, grievance handling, breach response.

## 9. PCI DSS (conditional)
- BANK APP should avoid storing PAN/CVV; use tokenized references from processor (`PROPOSED DESIGN`).
- If any component touches cardholder data, isolate scope and validate PCI controls.
- Card PIN/Green PIN handled by authorized processor/HSM workflows only.

## 10. Governance
- Compliance review at each phase gate.
- Change management with risk assessment.
- Access reviews and audit sampling.
- Annual/periodic control testing (`PROPOSED DESIGN`).

## 11. Open decisions
- Exact RBI/NPCI/other circulars applicable per participating bank (O-011).
- Who is data fiduciary/processor per deployment model (O-COMP-001).
- STR/CTR filing workflow ownership and integration (O-COMP-002).