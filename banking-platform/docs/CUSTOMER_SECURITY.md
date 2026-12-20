# CUSTOMER SECURITY

## 1. Scope
Customer-facing security controls for web/mobile-friendly banking portal.

## 2. Authentication & session (CONFIRMED/PROPOSED)
- Secure login with strong password hashing (Argon2id) and MFA.
- Step-up authentication for sensitive actions: new beneficiary, high-value transfer, profile/KYC change, card controls, limit changes.
- Session timeout/idle logout; absolute expiry; logout from all devices.
- Device management: list trusted/recent devices, revoke device/session.

## 3. Device & risk signals
- FingerprintJS may be used as **optional** browser/device risk signal only (CONFIRMED).
- Not biometric fingerprint auth; never replaces MFA.
- Combine with IP reputation, velocity, impossible travel, device novelty, and transaction anomaly rules (`PROPOSED DESIGN`).

## 4. Transaction protection
- Beneficiary cooling period for new payees (configurable).
- Per-transaction/daily/channel limits.
- Alerts on login, beneficiary add, password/MFA change, large txn, card status change.
- Confirmation screen showing payee, amount, charges, reference before final submit.

## 5. Account recovery
- Secure forgot-password/reset with verified channel + MFA/OTP + rate limiting.
- Recovery does not bypass KYC/step-up for risky actions.
- All recovery events audited.

## 6. Customer notifications
- Mandatory alerts for security-sensitive events (configurable by policy/regulation).
- In-app + SMS/email/push as available.

## 7. Anti-fraud UX
- Show last login time/device.
- Mask sensitive data by default.
- Clear warning for suspicious requests/scams (education banners) (`PROPOSED DESIGN`).
- No exposure of internal error details.

## 8. Data rights & privacy
- Customer can view profile, devices, sessions, statements, and service requests per policy.
- Sensitive updates may require branch/KYC verification. 

## 9. Threat Scenarios & Mitigations (Customer Channel)

| Threat | Scenario | Mitigation (Design) |
|---|---|---|
| **Phishing** | Fake login page captures credentials. | Domain verification (EV cert), user education, anti-phishing code (future), MFA enforcement. |
| **Credential Stuffing** | Bot tries leaked passwords. | Rate limiting, CAPTCHA, breached-password check, device fingerprinting, account lockout. |
| **Session Hijacking** | Stolen cookie/token. | HttpOnly/Secure cookies, short token TTL, device binding, IP anomaly check, session revocation. |
| **SIM Swap** | Attacker takes over phone number for OTP. | Cooling period for new device/SIM, multi-channel alerts, step-up for SIM change, beneficiary cooling. |
| **Social Engineering** | User tricked into approving txn. | Clear "Warning" screens, explicit payee name/amount confirmation, delay for new beneficiaries. |
| **Malware/Overlay** | Screen overlay on mobile web. | (Mobile app future) Web: CSP, frame-busting; advise user hygiene. |
| **Man-in-the-Middle** | Intercepted traffic. | TLS 1.2+, HSTS, cert pinning (mobile app). |
 

## 10. Security Copy Guidelines (UX Writing)

**Goal**: Be clear, calm, and actionable. Do not blame the user.

| Scenario | Bad Copy | Good Copy |
|---|---|---|
| **Login Failure** | "Error 403: Invalid credentials." | "Incorrect username or password. Please try again." |
| **Account Locked** | "You are banned." | "Your account is temporarily locked for security. Please reset your password or contact support." |
| **MFA Prompt** | "Enter OTP." | "Enter the 6-digit code sent to your mobile ending in **89. This helps us verify it's you." |
| **New Beneficiary** | "Beneficiary added." | "Recipient added. For your security, you can transfer up to ₹5,000 for the first 24 hours." |
| **High Value Txn** | "Limit exceeded." | "This transfer exceeds your daily limit. To increase it, please visit Settings or contact your branch." |
| **Suspicious Activity** | "Fraud detected." | "We noticed unusual activity. For your safety, this transaction was paused. Please check your alerts." |
| **Password Reset** | "Check email." | "If an account exists, we've sent a reset link to your email. The link expires in 15 minutes." |

**Principles**:
- **Specific but Safe**: Don't reveal if a username exists (enum protection) but be helpful on format errors.
- **Explain "Why"**: "We ask for this to protect your account."
- **Actionable**: Always tell the user what to do next.
