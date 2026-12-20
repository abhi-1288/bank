# INTEGRATIONS

## 1. Principle
All external payment/KYC/card/FASTag services use **authorized** partner integrations. BANK APP stores internal source-of-truth state and reconciles with partner states (`CONFIRMED REQUIREMENT`).

## 2. Integration pattern (PROPOSED DESIGN)
- Adapter interface per domain (`PaymentRailAdapter`, `KycProviderAdapter`, `CardProcessorAdapter`, etc.).
- Outbound calls: timeout, retry with backoff, circuit breaker, correlation ID, signed requests.
- Inbound callbacks/webhooks: signature verification, timestamp window, idempotency, async processing.
- Secrets in secret manager; no credentials in code.
- Sandbox and production configs separated.

## 3. Integration catalog

| Integration | Purpose | Mode | Dependency |
|---|---|---|---|
| SMS (DLT compliant) | OTP/alerts | REST API/webhook DLR | EXTERNAL DEPENDENCY |
| Email | Statements/alerts | SMTP/API | EXTERNAL DEPENDENCY |
| Push notifications | Customer alerts | FCM/APNs/provider | EXTERNAL DEPENDENCY |
| KYC/PAN/CKYC/Aadhaar permitted flows | Identity verification | Partner API | EXTERNAL DEPENDENCY / OPEN DECISION |
| Sanctions/PEP screening | AML | Provider API/batch | EXTERNAL DEPENDENCY |
| UPI | P2P/P2M/collect/mandates as allowed | Sponsor bank/PA APIs | EXTERNAL DEPENDENCY |
| IMPS | Instant transfer | Bank/sponsor API | EXTERNAL DEPENDENCY |
| NEFT/RTGS | Bank transfers | Bank/rail interface | EXTERNAL DEPENDENCY |
| Card processor | Issue/block/PIN/transactions | Processor API | EXTERNAL DEPENDENCY |
| FASTag/NETC | Tag issuance/recharge | Partner API | EXTERNAL DEPENDENCY |
| Credit bureau | Loan underwriting | Bureau API | EXTERNAL DEPENDENCY |
| Object storage | Docs/images/statements | S3 API | EXTERNAL DEPENDENCY |
| KMS | Encryption keys | KMS API | EXTERNAL DEPENDENCY |

## 4. Reconciliation
- Every external financial integration has daily reconciliation.
- Status model: `INITIATED -> SENT -> ACKED -> SUCCESS/FAILED/REVERSED/UNKNOWN`.
- `UNKNOWN` triggers inquiry/recon; no blind retry that can duplicate money.

## 5. Failure handling
- Idempotent retries only for safe operations.
- DLQ/manual review for failed webhooks/events.
- Circuit breaker and fallback messaging.
- Partner outage runbooks.

## 6. Security
- mTLS/IP allowlist where supported.
- Webhook signature + replay protection.
- Minimal PII in payloads.
- Full request/response audit metadata (masked).