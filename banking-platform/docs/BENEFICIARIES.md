# BENEFICIARIES

## 1. Purpose
Manage payees/beneficiaries for customer-initiated transfers.

## 2. Requirements (CONFIRMED/PROPOSED)
- Customer can add, list, update (limited), and deactivate beneficiaries.
- Beneficiary types: internal account (same bank), external bank account (NEFT/RTGS/IMPS), UPI VPA (`PROPOSED DESIGN`).
- Fields: beneficiary_id, tenant_id, customer_id, nickname, payee name, account_no/VPA, IFSC (as applicable), bank name, type, status, created_at, verified_at.
- Account numbers stored as VARCHAR; masked in UI.

## 3. Controls
- Step-up auth/MFA for add/modify.
- Cooling period for new beneficiaries before high-value transfers (tenant-configurable; `PROPOSED DESIGN`).
- Limits for new beneficiary transfers.
- Duplicate beneficiary detection (tenant+customer+account/VPA).
- Beneficiary activation/deactivation audited.
- No deletion of records used in transactions; soft deactivate (`PROPOSED DESIGN`).

## 4. Workflow
`PENDING_VERIFICATION -> ACTIVE -> SUSPENDED/DEACTIVATED`
- Optional maker-checker for corporate beneficiaries.

## 5. Validation
- IFSC format validation.
- Account number format/length checks (configurable).
- VPA format validation for UPI.
- External name confirmation only via authorized partner capability (`EXTERNAL DEPENDENCY`); otherwise store user-provided name as unverified.

## 6. APIs (summary)
- `POST /beneficiaries` (idempotent), `GET /beneficiaries`, `PATCH /beneficiaries/{id}`, `POST /beneficiaries/{id}/deactivate`. 

## 7. Beneficiary Types & Fields (PROPOSED DESIGN)

| Type | Required Fields | Validation |
|---|---|---|
| **Internal (Same Bank)** | Account Number, Name (optional lookup) | Must exist in `accounts` table; Name must match (masked). |
| **External (Bank Account)** | Account Number, IFSC, Name, Bank Name | IFSC format; Account format (numeric/len); Luhn/mod check if applicable. |
| **UPI (VPA)** | VPA (e.g., user@bank), Name | VPA regex; VPA verification API (if available) to fetch name. |

## 8. Limits & Controls

| Control | Default (Example) | Configurable? |
|---|---|---|
| **Max Beneficiaries** | 20 per customer | Yes |
| **Cooling Period** | 30 mins (first txn limit ₹5,000) | Yes |
| **Daily Limit (New)** | ₹50,000 for first 24 hours | Yes |
| **Activation** | Immediate (after OTP) or Cooling | Yes |

## 9. Audit & Security
- All add/edit/delete actions logged with IP/Device/User.
- "Delete" is soft-delete (status=`DEACTIVATED`) to preserve transaction history.
- Cannot add self as beneficiary.
- Duplicate check: `(customer_id, account_no, ifsc)` must be unique.
