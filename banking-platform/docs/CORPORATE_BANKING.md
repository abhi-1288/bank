# CORPORATE BANKING

## 1. Purpose
Support business/corporate customers with controlled multi-user access and bulk operations.

## 2. Scope (CONFIRMED REQUIREMENT)
- Corporate banking.
- Business accounts.
- Multiple authorized signatories.
- Bulk salary payments.
- Bulk vendor payments.

## 3. Corporate model (PROPOSED DESIGN)
- Corporate customer (legal entity) with linked business accounts.
- Authorized signatories and corporate users linked to customer/entity.
- Operating mandate: singly/jointly/threshold-based (e.g., any 2 of 3).
- Role profiles: Corporate Admin, Initiator, Approver, Viewer.

## 4. Bulk payments
- Upload/create batch (salary/vendor) with validation.
- Batch states: DRAFT -> VALIDATED -> PENDING_APPROVAL -> APPROVED -> PROCESSING -> COMPLETED/PARTIALLY_FAILED/FAILED.
- Per-row status and error report.
- Idempotent batch execution; no duplicate row posting.
- Debit control account once per batch or per-row with atomic controls (design choice per rail) (`OPEN DECISION`).

## 5. Controls
- Maker-checker mandatory for bulk files and high-value corporate payments.
- Dual/multi approval per mandate.
- IP/device restrictions optional.
- Beneficiary management and cooling periods apply.
- Daily/transaction limits per corporate profile.

## 6. Services
- Account statements, GST/tax-friendly exports (as required), payroll templates.
- User activity and approval audit.
- API/file upload channels (secured) (`PROPOSED DESIGN`).

## 7. Dependencies
- Salary/vendor payout rails (IMPS/NEFT/RTGS/internal) via authorized integrations.
- KYC/KYB for legal entities (`EXTERNAL DEPENDENCY`).