# ACCOUNT NUMBERING

## 1. Purpose (CONFIRMED REQUIREMENT)
Define a configurable, concurrency-safe account-number generation engine for multi-bank, multi-branch, multi-product use. Account numbers identify account instances; they do **not** define product type.

## 2. Rules (CONFIRMED)
- Account numbers are stored as `VARCHAR`.
- Unique per tenant (and globally unique if desired by format).
- Configurable per bank; may vary by branch/product.
- Supports product-specific codes, configurable sequence lengths, leading zeros.
- Sequence locking and concurrency safety required.
- Format versioning required.
- Database `product_type` field is authoritative; never infer product type from number.
- Example `056 + 01 + 000564` is illustrative only, not an Indian banking standard.

## 3. Proposed format model (PROPOSED DESIGN)

```text
[tenant/bank prefix optional][branch code][product code][sequence][optional check digit]
```

Example config (illustrative):
- branch_code: `056` (3 chars)
- product_code: `01` (2 chars)
- sequence: `000564` (6 chars, zero-padded)
- rendered: `05601000564`

### 3.1 Configuration fields
| Field | Description |
|---|---|
| `series_code` | Human key (e.g., `SAVINGS_MUMBAI_MAIN`) |
| `tenant_id` | Owning bank |
| `branch_id` / branch_code pattern | Scope |
| `product_type` / product_code | Scope |
| `prefix_template` | Template tokens (branchCode, productCode, bankCode, custom) |
| `sequence_name` | DB sequence/row key |
| `sequence_padding` | e.g., 6 |
| `min_value` / `max_value` | Bounds |
| `check_digit_algorithm` | NONE / MOD10 / MOD11 / custom (if approved) |
| `format_version` | Integer/version id |
| `effective_from/to` | Validity window |
| `active` | Boolean |

## 4. Generation flow (PROPOSED DESIGN)

```text
begin tx
  resolve active series for (tenant, branch, product, effective_date)
  lock series row (SELECT ... FOR UPDATE)
  allocate next sequence value
  validate bounds / uniqueness
  render account_no from template
  insert account with account_no + account_no_version
  audit generation metadata
commit
```

### 4.1 Concurrency controls
- Row-level lock on `account_number_series` for the selected series.
- Unique constraint: `UNIQUE(tenant_id, account_no)`.
- Optional DB sequence per series for high throughput; still record allocation metadata.
- Retry on serialization conflict/deadlock with bounded attempts.
- Never allocate from application memory.

### 4.2 Failure handling
- If insert fails on unique constraint, log conflict, retry with next sequence (bounded).
- If series exhausted, fail with operational alert; do not reuse numbers.
- If format version changes, new accounts use new version; existing accounts retain old numbers.

## 5. Validation rules
- Allowed chars: digits by default; alphanumeric allowed only if tenant config permits (`PROPOSED DESIGN`).
- Length min/max enforced by config and DB check.
- No PII embedded (no phone/Aadhaar/PAN fragments).
- No leading/trailing spaces; normalized to canonical case.
- Check digit (if enabled) validated on input.

## 6. Data model

```sql
-- Illustrative shape; implemented config is in db/migrations/V002__core_banking.sql
account_number_series(
  tenant_id uuid,
  series_id uuid,
  branch_id uuid null,
  product_type varchar,
  product_code varchar,
  prefix_template varchar,
  separator varchar,
  sequence_padding int,
  next_value bigint,
  min_value bigint,
  max_value bigint,
  format_version int,
  check_digit_mode varchar,
  active boolean,
  effective_from date,
  effective_to date,
  version bigint
)
account_number_allocations(
  tenant_id uuid,
  allocation_id uuid,
  series_id uuid,
  account_id uuid,
  account_no varchar,
  sequence_value bigint,
  format_version int,
  allocated_at timestamptz,
  allocated_by varchar
)
```

## 7. Search and resolution
- Exact lookup: `(tenant_id, account_no)` indexed.
- Branch/IFSC + account number search: resolve branch by IFSC within tenant, then account by number; verify branch match if account is branch-scoped.
- API returns masked account number where full number not required (`PROPOSED DESIGN`).

## 8. Administration
- HO can configure series (subject to approval workflow) (`PROPOSED DESIGN`).
- Changes are versioned and effective-dated; existing accounts unaffected.
- Deactivation prevents new allocations but keeps history.

## 9. Test cases (minimum)
- Concurrent allocations produce unique numbers.
- Exhausted series fails safely.
- Format/version switch allocates new format only for new accounts.
- Product type mismatch is rejected (product config must match series).
- Duplicate insert conflict retries safely.
- Invalid branch/product/format config rejected.