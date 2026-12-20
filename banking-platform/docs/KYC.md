# KYC (Know Your Customer)

## 1. Purpose
Define the KYC/AML onboarding and refresh workflow for BANK APP. This is a regulated process; final rules are bank- and regulator-approved (`EXTERNAL DEPENDENCY`).

## 2. Scope (CONFIRMED REQUIREMENT)
- Customer registration and KYC verification in Branch Portal.
- Customer KYC updates in Customer Portal (subject to verification).
- KYC workflow approvals, document capture, audit trail.
- Supports individual, joint, minor, and business customers (`PROPOSED DESIGN`).

## 3. KYC lifecycle (PROPOSED DESIGN)

```text
DRAFT -> DOCUMENTS_PENDING -> SUBMITTED -> IN_REVIEW -> VERIFIED / REJECTED / NEEDS_MORE_INFO
VERIFIED -> PERIODIC_REVIEW_DUE -> REVERIFICATION_IN_PROGRESS -> VERIFIED
VERIFIED -> RESTRICTED (on AML/fraud trigger) -> INVESTIGATION -> VERIFIED/REJECTED/BLOCKED
```

## 4. Customer types and requirements (PROPOSED DESIGN / EXTERNAL DEPENDENCY)

| Customer type | Minimum data (illustrative) | Verification |
|---|---|---|
| Individual resident | Name, DOB, address, identity, photo, signature, PAN/Form 60 per rule | Bank policy + approved KYC modes |
| Minor | Guardian details, minor proof, guardian KYC | Joint/guardian rules |
| NRI (future/optional) | Passport/visa/overseas address | Additional checks; licensing/policy dependent |
| Sole prop/business | Entity proof, owner KYC, address, activity | Enhanced due diligence as needed |
| Legal entity | Incorporation docs, directors/UBO, authorized signatories | EDD/UBO verification |

`OPEN DECISION`: exact accepted documents and eKYC modes per participating bank and applicable RBI/KYC norms.

## 5. Document handling
- Documents stored in private object storage; only metadata/checksum in DB (CONFIRMED).
- Each document: type, number (masked/tokenized where sensitive), issuer, issue/expiry, file object key, checksum, version, verification status, verifier, timestamp.
- Customer photograph reference and signature serial number stored (CONFIRMED).
- Document versioning and upload history (CONFIRMED).
- Access permissions and audit logs (CONFIRMED).

## 6. Verification methods (EXTERNAL DEPENDENCY)
| Method | Use | Notes |
|---|---|---|
| In-person branch verification | Default/strong | Staff verifies originals/copies per policy |
| CKYC | Fetch/confirm KYC record | Requires authorized integration |
| PAN verification | Identity/tax identity | Authorized API |
| Aadhaar eKYC/Offline XML/QR | If bank policy permits | Must follow UIDAI/RBI/DPDP rules; do not store prohibited data |
| Video KYC | Optional | Regulated process; bank approval required |
| Sanctions/PEP screening | AML | Third-party/provider integration |

`ASSUMPTION`: No raw Aadhaar number storage unless explicitly approved and legally required; prefer tokenized/reference number per permitted design.

## 7. Risk classification (PROPOSED DESIGN)
- Levels: Low / Medium / High.
- Inputs: customer type, geography, occupation, PEP, sanctions match, product risk, transaction behavior.
- High risk triggers EDD, senior approval, and monitoring.
- Risk model/rules are bank-configurable and auditable.

## 8. AML controls
- Sanctions/PEP screening at onboarding and periodic refresh (`EXTERNAL DEPENDENCY`).
- Alert/case creation for matches; no auto-reject without review for potential false positives (`PROPOSED DESIGN`).
- Suspicious transaction monitoring hooks to fraud/AML case management.
- CTR/STR/SAR workflows are compliance-operated; system provides data/case/audit support (`OPEN DECISION` on exact filings).

## 9. Maker-checker
- KYC creation/edits by maker; verification/approval by authorized checker.
- No self-approval.
- Sensitive field changes (name/DOB/ID number) require workflow + audit.

## 10. Periodic refresh (PROPOSED DESIGN)
- Refresh schedule based on risk: High (e.g., 2y), Medium (8y), Low (10y) — illustrative; bank policy decides.
- System tracks due dates and notifies customer/staff.
- Expired KYC can restrict high-risk operations per policy.

## 11. Privacy & consent
- Capture purpose/consent records where required.
- Minimize PII; mask sensitive values.
- Data retention per bank policy/law (see DATA_PRIVACY.md).

## 12. APIs / events (summary)
- `POST /kyc/applications`, `POST /kyc/applications/{id}/documents`, `POST /kyc/applications/{id}/submit`, `POST /kyc/applications/{id}/approve|reject|request-info`
- Events: `KycSubmitted`, `KycVerified`, `KycRejected`, `KycReviewDue`.

## 13. Acceptance criteria
- KYC cannot be marked verified without required documents/checks per product policy.
- All KYC decisions have actor, timestamp, reason, and audit record.
- Customer cannot activate restricted products before required KYC status.