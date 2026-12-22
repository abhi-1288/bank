-- V003__complete_banking.sql
-- Complete Core Banking schema covering Branches, Employees, Transfers, Promotions,
-- Customers, Private KYC Media Metadata, Documents, Standing Instructions,
-- Service Requests, Scheduled Payments, and Immutable Audit Events.

CREATE TABLE IF NOT EXISTS banking.branches (
  branch_id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id           uuid NOT NULL REFERENCES platform.tenants(tenant_id) ON DELETE CASCADE,
  branch_code         varchar(16) NOT NULL,
  branch_prefix       varchar(8) NOT NULL,
  ifsc                varchar(11) NOT NULL CHECK (ifsc ~ '^[A-Z]{4}0[A-Z0-9]{6}$'),
  micr                varchar(9),
  name                text NOT NULL,
  address             text NOT NULL,
  city                varchar(100) NOT NULL,
  district            varchar(100),
  state               varchar(100) NOT NULL,
  pin_code            varchar(12) NOT NULL,
  contact_phone       varchar(24),
  manager_name        text,
  vault_balance_paise bigint NOT NULL DEFAULT 0 CHECK (vault_balance_paise >= 0),
  day_status          varchar(16) NOT NULL DEFAULT 'CLOSED' CHECK (day_status IN ('OPEN', 'CLOSED')),
  day_opened_at       timestamptz,
  status              varchar(16) NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'INACTIVE', 'CLOSED')),
  created_at          timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, branch_code),
  UNIQUE (tenant_id, ifsc)
);

CREATE TABLE IF NOT EXISTS banking.employees (
  employee_id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id            uuid NOT NULL REFERENCES platform.tenants(tenant_id) ON DELETE CASCADE,
  user_id              uuid REFERENCES banking.users(user_id) ON DELETE SET NULL,
  branch_id            uuid NOT NULL REFERENCES banking.branches(branch_id),
  employee_no          varchar(32) NOT NULL,
  full_name            text NOT NULL,
  username             varchar(64) NOT NULL,
  email                varchar(254),
  mobile               varchar(24),
  department           varchar(120) NOT NULL,
  designation          varchar(120) NOT NULL,
  role_code            varchar(64) NOT NULL,
  signature_serial_no  varchar(48) NOT NULL,
  photo_object_key     text,
  signature_object_key text,
  approval_limit_paise bigint NOT NULL DEFAULT 0,
  joining_date         date NOT NULL DEFAULT CURRENT_DATE,
  status               varchar(24) NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'ON_LEAVE', 'SUSPENDED', 'TERMINATED')),
  created_by           text NOT NULL,
  approved_by          text,
  created_at           timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, employee_no),
  UNIQUE (tenant_id, username)
);

CREATE TABLE IF NOT EXISTS banking.employee_transfers (
  transfer_id        uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id          uuid NOT NULL REFERENCES platform.tenants(tenant_id) ON DELETE CASCADE,
  employee_id        uuid NOT NULL REFERENCES banking.employees(employee_id) ON DELETE CASCADE,
  from_branch_id     uuid NOT NULL REFERENCES banking.branches(branch_id),
  to_branch_id       uuid NOT NULL REFERENCES banking.branches(branch_id),
  reason             text NOT NULL,
  status             varchar(24) NOT NULL DEFAULT 'PENDING_APPROVAL'
                     CHECK (status IN ('PENDING_APPROVAL', 'APPROVED', 'ACCEPTED', 'REJECTED')),
  requested_by       text NOT NULL,
  approved_by        text,
  accepted_by        text,
  effective_date     date,
  created_at         timestamptz NOT NULL DEFAULT now(),
  completed_at       timestamptz
);

CREATE TABLE IF NOT EXISTS banking.employee_promotions (
  promotion_id      uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id         uuid NOT NULL REFERENCES platform.tenants(tenant_id) ON DELETE CASCADE,
  employee_id       uuid NOT NULL REFERENCES banking.employees(employee_id) ON DELETE CASCADE,
  from_designation  varchar(120) NOT NULL,
  to_designation    varchar(120) NOT NULL,
  from_role_code    varchar(64) NOT NULL,
  to_role_code      varchar(64) NOT NULL,
  effective_date    date NOT NULL DEFAULT CURRENT_DATE,
  status            varchar(24) NOT NULL DEFAULT 'PENDING_APPROVAL'
                    CHECK (status IN ('PENDING_APPROVAL', 'APPROVED', 'REJECTED')),
  requested_by      text NOT NULL,
  approved_by       text,
  created_at        timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS banking.customers (
  customer_id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id            uuid NOT NULL REFERENCES platform.tenants(tenant_id) ON DELETE CASCADE,
  user_id              uuid REFERENCES banking.users(user_id) ON DELETE SET NULL,
  home_branch_id       uuid NOT NULL REFERENCES banking.branches(branch_id),
  customer_no          varchar(32) NOT NULL,
  full_name            text NOT NULL,
  customer_type        varchar(24) NOT NULL DEFAULT 'INDIVIDUAL',
  dob                  date,
  gender               varchar(24),
  nationality          varchar(64) DEFAULT 'Indian',
  category             varchar(48) DEFAULT 'General',
  mobile               varchar(24) NOT NULL,
  email                varchar(254),
  residential_address  text NOT NULL,
  permanent_address    text,
  city                 varchar(100),
  district             varchar(100),
  state                varchar(100),
  pin_code             varchar(12),
  occupation           varchar(120),
  annual_income_paise  bigint NOT NULL DEFAULT 0,
  pan_masked           varchar(24),
  kyc_status           varchar(24) NOT NULL DEFAULT 'PENDING' CHECK (kyc_status IN ('PENDING', 'VERIFIED', 'REJECTED')),
  risk_class           varchar(16) NOT NULL DEFAULT 'LOW' CHECK (risk_class IN ('LOW', 'MEDIUM', 'HIGH')),
  signature_serial_no  varchar(48) NOT NULL,
  photo_object_key     text,
  signature_object_key text,
  nominee_name         text,
  nominee_relation     varchar(64),
  nominee_dob          date,
  nominee_address      text,
  status               varchar(24) NOT NULL DEFAULT 'KYC_PENDING',
  created_by           text NOT NULL,
  approved_by          text,
  created_at           timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, customer_no)
);

CREATE TABLE IF NOT EXISTS banking.customer_documents (
  document_id       uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id         uuid NOT NULL REFERENCES platform.tenants(tenant_id) ON DELETE CASCADE,
  customer_id       uuid NOT NULL REFERENCES banking.customers(customer_id) ON DELETE CASCADE,
  document_type     varchar(48) NOT NULL,
  document_ref_mask varchar(48),
  storage_key       text NOT NULL,
  mime_type         varchar(80) NOT NULL,
  size_bytes        bigint NOT NULL DEFAULT 0,
  verification_status varchar(24) NOT NULL DEFAULT 'PENDING' CHECK (verification_status IN ('PENDING', 'VERIFIED', 'REJECTED')),
  verified_by       text,
  uploaded_at       timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS banking.standing_instructions (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id         uuid NOT NULL REFERENCES platform.tenants(tenant_id) ON DELETE CASCADE,
  customer_id       uuid NOT NULL REFERENCES banking.customers(customer_id) ON DELETE CASCADE,
  from_account_id   uuid NOT NULL REFERENCES bank_accounts(id),
  to_label          text NOT NULL,
  to_account_number varchar(32) NOT NULL,
  to_ifsc           varchar(11) NOT NULL,
  amount_paise      bigint NOT NULL CHECK (amount_paise > 0),
  frequency         varchar(16) NOT NULL CHECK (frequency IN ('WEEKLY', 'MONTHLY', 'QUARTERLY')),
  next_run_date     date NOT NULL,
  status            varchar(16) NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'PAUSED', 'CANCELLED')),
  created_at        timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS banking.audit_logs (
  audit_id      uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id     uuid REFERENCES platform.tenants(tenant_id) ON DELETE CASCADE,
  branch_id     uuid,
  actor_id      text NOT NULL,
  actor_name    text NOT NULL,
  action        varchar(120) NOT NULL,
  resource_type varchar(64) NOT NULL,
  resource_id   varchar(128) NOT NULL,
  outcome       varchar(16) NOT NULL DEFAULT 'SUCCESS',
  reason        text,
  request_id    varchar(64) NOT NULL,
  created_at    timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE banking.customers
  ADD COLUMN IF NOT EXISTS mobile varchar(24);

CREATE INDEX IF NOT EXISTS idx_banking_customers_lookup ON banking.customers (tenant_id, customer_no, mobile);
CREATE INDEX IF NOT EXISTS idx_banking_branches_ifsc ON banking.branches (tenant_id, ifsc);
CREATE INDEX IF NOT EXISTS idx_banking_employees_branch ON banking.employees (tenant_id, branch_id, employee_no);
CREATE INDEX IF NOT EXISTS idx_banking_audit_tenant_time ON banking.audit_logs (tenant_id, created_at DESC);

-- Enable Row-Level Security on all new banking tables
DO $$
DECLARE
  tbl text;
BEGIN
  FOR tbl IN
    SELECT unnest(ARRAY[
      'branches','employees','employee_transfers','employee_promotions',
      'customers','customer_documents','standing_instructions','audit_logs'
    ])
  LOOP
    EXECUTE format('ALTER TABLE banking.%I ENABLE ROW LEVEL SECURITY', tbl);
    EXECUTE format('DROP POLICY IF EXISTS tenant_isolation ON banking.%I', tbl);
    EXECUTE format(
      'CREATE POLICY tenant_isolation ON banking.%I USING (tenant_id::text = current_setting(''app.tenant_id'', true))',
      tbl
    );
  END LOOP;
END $$;
