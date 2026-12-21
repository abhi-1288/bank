# API

> This is a target API specification. The implemented subset and signed-cookie auth are listed in `TASKS.md` and `CHANGELOG.md`. SPECIFICATION

## 1. Principles (PROPOSED DESIGN)
- Style: REST, JSON, versioned under `/api/v1`.
- Auth: OAuth2/OIDC bearer tokens (`PROPOSED`; current implementation uses signed session cookies via `jose`); tenant resolved from trusted token claims/context.
- Money: decimal strings (e.g., `"1000.00"`), never floats. Currency explicit (`INR`).
- IDs: UUIDs internally; business IDs (customer_no, account_no) as strings.
- Dates/times: ISO-8601 UTC (`2026-12-20T10:15:30Z`); business date as `YYYY-MM-DD`.
- Errors: RFC 7807 Problem Details (`type`, `title`, `status`, `detail`, `code`, `traceId`, `errors[]`).
- Pagination: cursor-based for lists (`limit`, `cursor`, `nextCursor`); default limit 25, max 100.
- Idempotency: `Idempotency-Key` header required for money-movement and create-like commands that must not duplicate.

## 2. Security & tenancy
- Most endpoints are authenticated; login/signup are public alongside health.
- `tenant_id` derived from token/domain mapping; client-supplied tenant is ignored for authz.
- RBAC/ABAC enforced server-side.
- Audit: actor, tenant, action, resource, IP/device, request/correlation IDs.
- Rate limits per IP/user/device/tenant.

## 3. Common headers
| Header | Use |
|---|---|
| `Authorization: Bearer <token> (`PROPOSED`; current implementation uses a signed session cookie)` | Auth |
| `Idempotency-Key: <uuid>` | Required for money/critical commands |
| `X-Correlation-Id` | Optional client correlation; server generates if absent |
| `X-Request-Id` | Server response |

## 4. Core endpoint groups (summary)

### 4.1 Platform Admin (`/api/v1/platform/*`)
| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/platform/tenants` | Provision tenant (platform role) |
| GET | `/platform/tenants` | List tenants |
| PATCH | `/platform/tenants/{tenantId}` | Update tenant config/status |
| GET | `/platform/health` | Platform health summary |

### 4.2 Auth & session
| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/auth/login` | Initiate login (or OIDC flow) |
| POST | `/auth/mfa/verify` | Verify MFA |
| POST | `/auth/refresh` | Rotate refresh token |
| POST | `/auth/logout` | Revoke session |
| GET | `/me/sessions` | List sessions/devices |
| POST | `/me/sessions/{id}/revoke` | Revoke session |

### 4.3 Customers / KYC
| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/customers` | Create customer (branch/HO) |
| GET | `/customers/{customerId}` | Get customer |
| GET | `/customers/search` | Search (authorized; audited) |
| POST | `/customers/{customerId}/kyc` | Start KYC case |
| POST | `/kyc/{kycId}/documents` | Upload doc metadata + signed URL flow |
| POST | `/kyc/{kycId}/submit` | Submit for review |
| POST | `/kyc/{kycId}/approve` | Approve (maker-checker) |
| POST | `/kyc/{kycId}/reject` | Reject with reason |

### 4.4 Accounts
| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/accounts` | Open account request |
| GET | `/accounts/{accountId}` | Account details |
| GET | `/customers/{customerId}/accounts` | List customer accounts |
| POST | `/accounts/{accountId}/freeze` | Freeze (workflow/permission) |
| POST | `/accounts/{accountId}/close` | Closure request |
| GET | `/accounts/{accountId}/statement` | Statement (date range) |

### 4.5 Transfers & payments
| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/beneficiaries` | Add beneficiary |
| POST | `/transfers/internal` | Internal transfer (idempotent) |
| POST | `/payments/neft` | NEFT instruction (idempotent) |
| POST | `/payments/rtgs` | RTGS instruction |
| POST | `/payments/imps` | IMPS instruction |
| POST | `/payments/upi/collect` | UPI collect/request (partner-dependent) |
| GET | `/payments/{paymentId}` | Payment status |

### 4.6 Ledger (internal/admin)
| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/ledger/journals` | Post journal (system/internal privileged) |
| POST | `/ledger/journals/{id}/reverse` | Create reversal (workflow) |
| GET | `/ledger/accounts/{glId}/balance` | GL balance |

### 4.7 Workflow/approvals
| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/approvals/inbox` | Pending tasks |
| POST | `/approvals/{taskId}/approve` | Approve |
| POST | `/approvals/{taskId}/reject` | Reject |
| POST | `/approvals/{taskId}/delegate` | Delegate |

### 4.8 Branch/cash
| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/branches/{branchId}/day/open` | Open branch day |
| POST | `/branches/{branchId}/day/close` | Close branch day |
| POST | `/teller/sessions` | Open teller session |
| POST | `/cash/deposits` | Cash deposit (idempotent) |
| POST | `/cash/withdrawals` | Cash withdrawal (idempotent) |
| POST | `/vault/transfers` | Vault transfer |

## 5. Example contracts

### 5.1 Create internal transfer
Request:
```json
{
  "sourceAccountId": "uuid",
  "beneficiaryId": "uuid",
  "amount": "2500.00",
  "currency": "INR",
  "remarks": "Rent",
  "mode": "IMPS"
}
```
Headers: `Idempotency-Key: 8f7...`
Response `201`:
```json
{
  "paymentId": "uuid",
  "status": "PENDING_APPROVAL",
  "amount": "2500.00",
  "currency": "INR",
  "reference": "TXN202612200001"
}
```

### 5.2 Error (RFC 7807)
```json
{
  "type": "https://api.bankapp.example/errors/insufficient-funds",
  "title": "Insufficient funds",
  "status": 409,
  "code": "BANK-ACCT-409-01",
  "detail": "Available balance is lower than requested amount.",
  "traceId": "..."
}
```

## 6. Idempotency rules
- Required for: cash deposit/withdrawal, transfers, payment instructions, journal posting commands, beneficiary-creation commands that trigger external side effects.
- Server stores key + request hash + response.
- Reuse with same payload returns same response; different payload => 409.
- Keys scoped by tenant + endpoint/operation.

## 7. Versioning & deprecation
- URI versioning (`/api/v1`).
- Backward-compatible additive changes in minor releases.
- Breaking changes require new version and deprecation window (`PROPOSED DESIGN`).

## 8. Webhooks (PROPOSED DESIGN)
- For partner callbacks (payment status, KYC, card events).
- Signed payload (HMAC/public key), timestamp tolerance, replay protection, idempotent processing.
- Acknowledge quickly; process async via outbox/queue.

## 9. Open decisions
- GraphQL for dashboards? (default no; REST only).
- BFF pattern per frontend app (`PROPOSED DESIGN` recommended for session/cookie security).