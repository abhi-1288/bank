# NOTIFICATIONS

## 1. Purpose
Provide reliable, auditable customer/staff notifications.

## 2. Channels (PROPOSED DESIGN)
- In-app notifications (mandatory baseline).
- SMS (DLT compliant in India) for critical alerts (`EXTERNAL DEPENDENCY`).
- Email for statements/alerts.
- Push notifications (optional).

## 3. Events
- Auth/security: login, new device, password/MFA change, session revoke.
- Transactions: debit/credit, transfer status, failed txn, limit breach.
- Services: beneficiary added, KYC status, card status, SI execution/failure, loan due.
- Staff: approval pending, SLA breach, EOD failures, fraud alerts.

## 4. Template management
- Tenant-configurable templates with variables.
- Versioned templates; approval for production changes.
- Language support: English/Hindi (CONFIRMED scope).
- DLT template IDs/headers mapped for SMS (`EXTERNAL DEPENDENCY`).

## 5. Delivery model
- Domain event -> outbox -> notification worker -> provider adapter.
- Idempotent send key per event+recipient+channel.
- Retries with backoff; DLQ after max attempts.
- Delivery status tracked: QUEUED/SENT/DELIVERED/FAILED/BOUNCED.

## 6. Preferences & compliance
- Customer preferences per category where legally allowed.
- Mandatory security/transaction alerts cannot be fully opted out where required by policy/regulation (`EXTERNAL DEPENDENCY`).
- Quiet hours for marketing only (not for security alerts).

## 7. Security/privacy
- No OTP/PIN/full credentials in logs.
- Mask PII in templates/logs.
- Audit template changes and bulk sends. 

## 8. Notification Catalog (PROPOSED DESIGN)

| Category | Event | Channels (Default) | Mandatory? |
|---|---|---|---|
| **Security** | Login (New Device) | SMS, Email, Push | Yes |
| | Password/MFA Change | SMS, Email | Yes |
| | Beneficiary Added | SMS, Email | Yes |
| | High-Value Txn | SMS, Email | Yes |
| **Transaction** | Debit/Credit | SMS, Push, In-App | Yes (Debit) |
| | Transfer Failed | SMS, Push, In-App | Yes |
| | Balance Low | Push, In-App | No |
| **Service** | KYC Approved/Rejected | SMS, Email | Yes |
| | Card Blocked/Issued | SMS, Email | Yes |
| | Statement Ready | Email, In-App | No |
| **Ops (Staff)** | Approval Pending | In-App, Email | Yes |
| | EOD Failure | Email, SMS | Yes |

*Note: "Mandatory" means user cannot opt-out (regulatory/security requirement).*
 

## 9. Delivery, Retry & Opt-Out (PROPOSED DESIGN)

### 9.1 Delivery Pipeline
1.  **Event**: Core system emits event (e.g., `TransferSuccess`).
2.  **Preference Check**: System checks user preferences and mandatory rules.
3.  **Outbox**: Notification record created in DB (status `QUEUED`).
4.  **Worker**: Picks up record, calls Provider Adapter (SMS/Email).
5.  **Callback**: Provider sends DLR (Delivery Receipt) -> status updated to `DELIVERED`/`FAILED`.

### 9.2 Retry Policy
- **Transient Failures** (Network/Timeout): Retry 3 times with exponential backoff (1m, 5m, 15m).
- **Permanent Failures** (Invalid Number/Blocked): Mark `FAILED`, do not retry.
- **DLQ**: After max retries, move to Dead Letter Queue for ops review.

### 9.3 Opt-Out Matrix

| Category | Can Opt-Out? | Method |
|---|---|---|
| **Security/OTP** | **NO** | N/A |
| **Transactional** (Debit/Credit) | **NO** (usually) | Regulator mandate (e.g. RBI requires debit alerts). |
| **Service/Updates** | Yes | Settings > Notifications |
| **Marketing** | Yes | Settings / SMS "STOP" (DLT compliant) |

**Constraint**: Critical fraud alerts must always be delivered regardless of preferences.
