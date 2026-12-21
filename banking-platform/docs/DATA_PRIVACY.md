# DATA PRIVACY

## 1. Purpose
Define privacy and data-protection handling for BANK APP in India context. Final obligations depend on applicable law, regulator guidance, and bank role (`EXTERNAL DEPENDENCY`).

## 2. Principles (PROPOSED DESIGN)
- Lawfulness/fairness/transparency.
- Purpose limitation.
- Data minimization.
- Accuracy.
- Storage limitation/retention.
- Security safeguards.
- Accountability and auditability.

## 3. Data categories
| Category | Examples | Sensitivity |
|---|---|---|
| Identity/KYC | name, DOB, address, IDs, photo, signature | High |
| Contact | phone, email, address | High |
| Financial | accounts, balances, transactions, loans | High |
| Credentials/security | password hash, MFA secrets metadata, device IDs | Critical |
| Operational | logs, tickets, approvals | Medium/High |
| Platform config | tenant settings, product rules | Medium |

## 4. DPDP-aligned controls (current policy + proposed workflow)
- Notice: clear privacy notice at onboarding and relevant points.
- Consent/legitimate use: capture consent where required; record purpose and timestamp.
- Data principal rights workflow (access/correction/erasure/nomination/grievance as applicable) (`EXTERNAL DEPENDENCY` for exact process).
- Grievance contact and SLA per policy.
- Breach notification process per applicable rules.

## 5. Data minimization & masking
- Collect only required fields per product/KYC policy.
- Mask PII in UI/logs (phone/email/account/ID numbers).
- No secrets/PIN/CVV in logs.
- Avoid storing raw Aadhaar unless explicitly approved and legally permitted.

## 6. Retention & deletion
- Retention schedule by data class (ledger, KYC, audit, sessions, logs) (`OPEN DECISION`).
- Financial/ledger records retained per statutory/bank policy; not hard-deleted.
- Right-to-erasure requests handled subject to legal/regulatory retention obligations.
- Secure deletion/anonymization for eligible records.

## 7. Access control
- RBAC/ABAC and tenant isolation.
- Need-to-know access to PII.
- Access logging and periodic review.

## 8. Cross-border / vendor processing (EXTERNAL DEPENDENCY)
- Identify data residency constraints per bank/contract.
- Vendor DPAs and security assessments.
- Approved sub-processors list.

## 9. Privacy by design checklist
- DPIA/privacy review for new high-risk features.
- Default privacy-safe configs.
- PII in tests only synthetic.
- Data export controls and audit.