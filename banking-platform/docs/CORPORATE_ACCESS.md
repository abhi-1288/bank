# CORPORATE ACCESS & SIGNATORIES

## 1. Purpose
Define access control for corporate/business banking users.

## 2. Roles (PROPOSED DESIGN)
| Role | Capabilities |
|---|---|
| Corporate Admin | Manage corporate users, view mandates, manage beneficiaries (subject to approval), view all accounts |
| Initiator | Create payments/batches/beneficiaries, view assigned accounts |
| Approver | Approve/reject payments/batches/beneficiaries per mandate |
| Viewer | Read-only balances/statements/status |

## 3. Mandate / signatory model
- Account-level mandate defines who can approve and how many approvals required.
- Modes: single, any N, specific combination, amount-tiered.
- Signatory records include identity/KYC status, authority limits, effective dates.
- Mandate changes require maker-checker and audit.

## 4. Controls
- Initiator cannot be sole approver when policy requires dual control.
- Approval requires step-up MFA.
- User-to-account mapping explicit; no default access to all corporate accounts.
- Session/device controls same or stricter than retail.
- All actions audited with corporate user ID and legal-entity context.

## 5. Onboarding
- Corporate entity KYC/KYB completed first (`EXTERNAL DEPENDENCY`).
- Authorized signatory proof and board resolution/mandate documents captured.
- Bank verifies and activates users.