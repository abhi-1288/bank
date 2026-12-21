# DATABASE DESIGN — PostgreSQL

## 1. Principles (CONFIRMED REQUIREMENT)
- PostgreSQL is the core relational system of record.
- Money uses `NUMERIC` (never float). Account numbers use `VARCHAR`.
- Posted financial records are immutable; corrections via reversals.
- Strict tenant isolation. RLS where appropriate.
- Migrations managed by `scripts/migrate.mjs` (`db/migrations/V*.sql`). Provider-portable SQL where practical.

## 2. Tenancy model

### 2.1 Shared-infrastructure mode (PROPOSED DESIGN)
- Schemas: `platform` (global control plane), `banking` (tenant-owned domain), `audit` (audit/event tables; can be in banking with strict controls).
- Tenant-owned tables have `tenant_id UUID NOT NULL` referencing `platform.tenants(tenant_id)`.
- Composite PK/unique indexes start with `tenant_id` where appropriate.
- RLS enabled on tenant tables:
  - Policy: `tenant_id = current_setting('app.tenant_id', true)::uuid`.
  - App DB role is non-superuser; migration role separate.

### 2.2 Dedicated-DB mode
- Same schema/migrations. `tenant_id` retained for portability and consistency.
- Platform registry stores tenant->DB connection metadata (secrets in vault).

## 3. Core table groups (logical)

### 3.1 Platform
| Table | Key fields | Notes |
|---|---|---|
| `platform.tenants` | tenant_id PK, tenant_code UNIQUE, name, legal_name, status, default_currency, timezone, created_at | Tenant/bank registry |
| `platform.tenant_configs` | tenant_id, config_key, config_value_json, version, effective_from | Versioned config |
| `platform.tenant_domains` | tenant_id, domain, app_type, is_primary | Routing |
| `platform.platform_users` | platform_user_id, email, status | No tenant financial access by default |
| `platform.platform_audit_events` | event_id, actor, action, target, payload_hash, created_at | Immutable |

### 3.2 Identity / RBAC
| Table | Key fields |
|---|---|
| `banking.users` | tenant_id, user_id PK, user_type (EMPLOYEE/CUSTOMER/PLATFORM-linked), customer_id nullable, employee_id nullable, status |
| `banking.credentials` | tenant_id, user_id, password_hash (Argon2id), password_version, mfa_required, locked_until |
| `banking.sessions` | tenant_id, session_id, user_id, device_id, issued_at, expires_at, absolute_expires_at, revoked_at, ip_hash |
| `banking.roles` | tenant_id, role_id, code, name, scope (PLATFORM/HO/BRANCH/CUSTOMER), active |
| `banking.permissions` | permission_code PK (global catalog) + tenant enablement table if needed |
| `banking.role_permissions` | tenant_id, role_id, permission_code |
| `banking.user_roles` | tenant_id, user_id, role_id, branch_id nullable, effective_from/to |
| `banking.designations` | tenant_id, designation_id, department, title, level, active |
| `banking.employees` | tenant_id, employee_id PK, user_id, employee_no VARCHAR UNIQUE(tenant), branch_id, designation_id, status, joining_date, signature_serial_no VARCHAR |

### 3.3 Customer / KYC
| Table | Key fields |
|---|---|
| `banking.customers` | tenant_id, customer_id PK, customer_no VARCHAR UNIQUE(tenant), type (INDIVIDUAL/JOINT/BUSINESS), full_name, dob/incorporation_date, status, primary_branch_id |
| `banking.customer_contacts` | tenant_id, customer_id, type, value_encrypted/value_hash, is_primary, verified_at |
| `banking.customer_addresses` | tenant_id, customer_id, type, line1..pin, country, verified_at |
| `banking.kyc_applications` | tenant_id, kyc_id, customer_id, status, risk_level, submitted_at, decided_at |
| `banking.kyc_documents` | tenant_id, doc_id, kyc_id/customer_id, doc_type, object_key, version, checksum, status |
| `banking.customer_photos` | tenant_id, photo_id, customer_id, object_key, checksum, captured_at, active |
| `banking.customer_signatures` | tenant_id, signature_id, customer_id, signature_serial_no VARCHAR, object_key, checksum, active |

### 3.4 Branch / operations
| Table | Key fields |
|---|---|
| `banking.branches` | tenant_id, branch_id, branch_code VARCHAR, ifsc VARCHAR(11), name, address, status, UNIQUE(tenant_id, ifsc) |
| `banking.vaults` | tenant_id, vault_id, branch_id, currency, active |
| `banking.teller_sessions` | tenant_id, session_id, branch_id, employee_id, opened_at, closed_at, status |
| `banking.cash_entries` | tenant_id, entry_id, branch_id, teller_session_id, direction (IN/OUT), amount NUMERIC(20,4), denomination_json, ref |

### 3.5 Products / accounts
| Table | Key fields |
|---|---|
| `banking.products` | tenant_id, product_id, product_type, code, name, status, config_version |
| `banking.account_number_series` | tenant_id, series_id, branch_id nullable, product_type, prefix VARCHAR, sequence_name, current_value bigint, padding, version, active |
| `banking.accounts` | tenant_id, account_id, account_no VARCHAR, customer_id, branch_id, product_id, product_type, currency, status, opened_at, closed_at, account_no_version |
| `banking.account_holds` | tenant_id, hold_id, account_id, amount NUMERIC(20,4), type, reason, status, expires_at |
| `banking.account_signatories` | tenant_id, account_id, customer_id, role (OWNER/JOINT/SIGNATORY/NOMINEE), limits |

**Constraints (PROPOSED):** `UNIQUE(tenant_id, account_no)`, `UNIQUE(tenant_id, customer_no)`, FK to tenant, check constraints for status/currency/amount >= 0.

### 3.6 Ledger (critical)
| Table | Key fields |
|---|---|
| `banking.gl_accounts` | tenant_id, gl_account_id, code, name, type (ASSET/LIABILITY/EQUITY/INCOME/EXPENSE), normal_balance, active |
| `banking.journal_entries` | tenant_id, journal_entry_id, entry_no, entry_date, value_date, status (POSTED/REVERSED), source_type, source_id, idempotency_key, description, posted_at |
| `banking.journal_lines` | tenant_id, line_id, journal_entry_id, gl_account_id, account_id nullable, dr_cr, amount NUMERIC(20,4), currency, narration |
| `banking.ledger_balances` | tenant_id, account_id/gl_account_id, ledger_balance NUMERIC(20,4), available_balance NUMERIC(20,4), as_of_entry_id, version |
| `banking.reversal_entries` | tenant_id, reversal_id, original_journal_entry_id, reversal_journal_entry_id, reason, approved_by |

**Invariants (CONFIRMED):**
- Journal entry is balanced: sum(debits)=sum(credits) per currency.
- Posted rows immutable (DB trigger/policy blocks UPDATE/DELETE on posted entries/lines).
- Idempotency key unique per tenant+source (`UNIQUE(tenant_id, source_type, idempotency_key)`).
- No negative amount; sign via dr/cr.

### 3.7 Payments / workflow / audit
| Table | Key fields |
|---|---|
| `banking.payment_instructions` | tenant_id, instruction_id, type, from_account_id, to_beneficiary/payee, amount NUMERIC(20,4), status, idempotency_key, external_ref |
| `banking.beneficiaries` | tenant_id, beneficiary_id, customer_id, name, account_no VARCHAR, ifsc, status, cooling_off_until |
| `banking.workflow_definitions` | tenant_id, definition_id, action_type, version, active, config_json |
| `banking.workflow_instances` | tenant_id, instance_id, definition_id, entity_type, entity_id, status, maker_id |
| `banking.approval_tasks` | tenant_id, task_id, instance_id, level, assignee_role/user, status, decision_reason, acted_at |
| `banking.audit_events` | tenant_id nullable for platform, event_id, actor_type/id, action, entity_type/id, before_hash, after_hash, payload_json (masked), ip, created_at |
| `banking.outbox_events` | event_id, tenant_id, aggregate_type/id, event_type, payload_json, status, available_at, published_at |

## 4. Indexing & partitioning (PROPOSED DESIGN)
- Tenant-first indexes: `(tenant_id, customer_no)`, `(tenant_id, account_no)`, `(tenant_id, ifsc)`, `(tenant_id, created_at)`.
- High-volume tables (`journal_lines`, `audit_events`, `outbox_events`, `notifications`, `payment_instructions`) partitioned by month/time or hash+time when scale requires.
- Partial indexes for active/pending statuses.

## 5. Data types & conventions
- PKs: `uuid` (or `uuidv7` where supported).
- Timestamps: `timestamptz` UTC.
- Money: `numeric(20,4)`; rates: `numeric(20,6)`; percentages stored as numeric rates.
- Identifiers exposed to business: `varchar` with length/check constraints.
- JSONB only for flexible config/payloads with schema version field; not for core financial facts.

## 6. RLS and access controls
- App connects with least-privilege role.
- Set tenant context at transaction start: `app.tenant_id`, `app.actor_id`, `app.request_id`.
- RLS policies for select/insert/update/delete on tenant tables.
- Sensitive columns (contact values, document refs) protected by app-layer encryption/masking; DB column encryption where needed (`PROPOSED DESIGN`).

## 7. Data retention (PROPOSED DESIGN)
- Financial ledger/audit: retain per statutory/bank policy (minimum configurable; legal hold supported).
- Sessions/tokens: short retention after expiry.
- Logs: hot/warm/cold tiers; PII masked.
- Soft delete only for non-financial master data where required; never for posted financial records.

## 8. Open decisions
- RLS + shared schema vs schema-per-tenant for large banks (O-002).
- Partition strategy thresholds (O-DB-001).
- Encryption-at-column for PII vs app-level only (O-DB-002).