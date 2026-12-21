-- V002__core_banking.sql
-- Multi-tenant Core Banking Schema Extension (PostgreSQL + RLS)
-- Companion SQL schema to the server-side modular monolith banking engine.

CREATE TABLE IF NOT EXISTS account_number_configs (
  tenant_id            uuid PRIMARY KEY REFERENCES platform.tenants(tenant_id) ON DELETE CASCADE,
  version              integer NOT NULL DEFAULT 1,
  branch_prefix_digits smallint NOT NULL DEFAULT 3 CHECK (branch_prefix_digits BETWEEN 2 AND 5),
  product_code_digits  smallint NOT NULL DEFAULT 2 CHECK (product_code_digits BETWEEN 2 AND 4),
  internal_prefix      varchar(4) NOT NULL DEFAULT '00',
  sequence_digits      smallint NOT NULL DEFAULT 6 CHECK (sequence_digits BETWEEN 4 AND 10),
  updated_by           text NOT NULL,
  updated_at           timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS banking_products (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id           uuid NOT NULL REFERENCES platform.tenants(tenant_id) ON DELETE CASCADE,
  code                varchar(32) NOT NULL,
  product_type_code   varchar(8) NOT NULL,
  name                text NOT NULL,
  category            varchar(16) NOT NULL CHECK (category IN ('DEPOSIT', 'LENDING', 'CARD', 'OTHER')),
  interest_rate_bps   integer NOT NULL DEFAULT 0,
  min_balance_paise   bigint NOT NULL DEFAULT 0,
  max_balance_paise   bigint NOT NULL DEFAULT 0,
  fee_paise           bigint NOT NULL DEFAULT 0,
  daily_tx_limit_paise bigint NOT NULL DEFAULT 0,
  approval_required   boolean NOT NULL DEFAULT true,
  status              varchar(16) NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'DRAFT', 'RETIRED')),
  version             integer NOT NULL DEFAULT 1,
  updated_at          timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, code)
);

CREATE TABLE IF NOT EXISTS account_sequences (
  tenant_id      uuid NOT NULL REFERENCES platform.tenants(tenant_id) ON DELETE CASCADE,
  branch_prefix  varchar(8) NOT NULL,
  product_code   varchar(8) NOT NULL,
  last_value     bigint NOT NULL DEFAULT 0,
  PRIMARY KEY (tenant_id, branch_prefix, product_code)
);

CREATE TABLE IF NOT EXISTS bank_accounts (
  id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id            uuid NOT NULL REFERENCES platform.tenants(tenant_id) ON DELETE CASCADE,
  customer_id          uuid NOT NULL,
  home_branch_id       uuid NOT NULL,
  opening_branch_id    uuid NOT NULL,
  servicing_branch_id  uuid NOT NULL,
  product_id           uuid NOT NULL REFERENCES banking_products(id),
  account_number       varchar(32) NOT NULL,
  ifsc                 varchar(11) NOT NULL CHECK (ifsc ~ '^[A-Z]{4}0[A-Z0-9]{6}$'),
  currency             char(3) NOT NULL DEFAULT 'INR',
  ledger_balance_paise bigint NOT NULL DEFAULT 0,
  hold_balance_paise   bigint NOT NULL DEFAULT 0,
  lien_balance_paise   bigint NOT NULL DEFAULT 0,
  status               varchar(24) NOT NULL DEFAULT 'PENDING_APPROVAL',
  freeze_mode          varchar(24) NOT NULL DEFAULT 'NONE',
  opened_at            timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, account_number)
);

CREATE TABLE IF NOT EXISTS ledger_accounts (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id     uuid NOT NULL REFERENCES platform.tenants(tenant_id) ON DELETE CASCADE,
  code          varchar(16) NOT NULL,
  name          text NOT NULL,
  type          varchar(16) NOT NULL CHECK (type IN ('ASSET', 'LIABILITY', 'INCOME', 'EXPENSE', 'EQUITY')),
  balance_paise bigint NOT NULL DEFAULT 0,
  UNIQUE (tenant_id, code)
);

CREATE TABLE IF NOT EXISTS journal_entries (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES platform.tenants(tenant_id) ON DELETE CASCADE,
  branch_id       uuid,
  reference       varchar(48) NOT NULL,
  idempotency_key varchar(128) NOT NULL,
  channel         varchar(24) NOT NULL,
  narration       text NOT NULL,
  posted_by       text NOT NULL,
  posted_at       timestamptz NOT NULL DEFAULT now(),
  status          varchar(16) NOT NULL DEFAULT 'POSTED' CHECK (status IN ('POSTED', 'REVERSED')),
  reversal_of_id  uuid REFERENCES journal_entries(id),
  UNIQUE (tenant_id, idempotency_key)
);

CREATE TABLE IF NOT EXISTS journal_lines (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id           uuid NOT NULL REFERENCES platform.tenants(tenant_id) ON DELETE CASCADE,
  journal_id          uuid NOT NULL REFERENCES journal_entries(id) ON DELETE CASCADE,
  ledger_account_code varchar(16) NOT NULL,
  account_number      varchar(32),
  debit_paise         bigint NOT NULL DEFAULT 0 CHECK (debit_paise >= 0),
  credit_paise        bigint NOT NULL DEFAULT 0 CHECK (credit_paise >= 0),
  CHECK (NOT (debit_paise > 0 AND credit_paise > 0))
);

CREATE TABLE IF NOT EXISTS deposits (
  id                          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id                   uuid NOT NULL REFERENCES platform.tenants(tenant_id) ON DELETE CASCADE,
  customer_id                 uuid NOT NULL,
  account_id                  uuid NOT NULL REFERENCES bank_accounts(id),
  type                        varchar(4) NOT NULL CHECK (type IN ('FD', 'RD')),
  certificate_no              varchar(48) NOT NULL,
  principal_or_installment_paise bigint NOT NULL CHECK (principal_or_installment_paise > 0),
  tenure_months               integer NOT NULL,
  interest_rate_bps           integer NOT NULL,
  payout_mode                 varchar(20) NOT NULL,
  auto_renew                  boolean NOT NULL DEFAULT true,
  maturity_date               date NOT NULL,
  maturity_amount_paise       bigint NOT NULL,
  status                      varchar(24) NOT NULL DEFAULT 'ACTIVE',
  created_at                  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS loans (
  id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id            uuid NOT NULL REFERENCES platform.tenants(tenant_id) ON DELETE CASCADE,
  customer_id          uuid NOT NULL,
  linked_account_id    uuid NOT NULL REFERENCES bank_accounts(id),
  loan_no              varchar(48) NOT NULL,
  product_name         text NOT NULL,
  principal_paise      bigint NOT NULL,
  outstanding_paise    bigint NOT NULL,
  interest_rate_bps    integer NOT NULL,
  tenure_months        integer NOT NULL,
  emi_paise            bigint NOT NULL,
  collateral           text,
  guarantor            text,
  npa_class            varchar(16) NOT NULL DEFAULT 'STANDARD',
  status               varchar(24) NOT NULL DEFAULT 'APPLIED',
  next_due_date        date,
  created_at           timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS cards (
  id                    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id             uuid NOT NULL REFERENCES platform.tenants(tenant_id) ON DELETE CASCADE,
  customer_id           uuid NOT NULL,
  account_id            uuid NOT NULL REFERENCES bank_accounts(id),
  type                  varchar(16) NOT NULL,
  masked_number         varchar(24) NOT NULL,
  network               varchar(16) NOT NULL,
  status                varchar(16) NOT NULL DEFAULT 'REQUESTED',
  online_enabled        boolean NOT NULL DEFAULT true,
  international_enabled boolean NOT NULL DEFAULT false,
  daily_limit_paise     bigint NOT NULL DEFAULT 5000000,
  green_pin_requested_at timestamptz
);

CREATE TABLE IF NOT EXISTS cheque_books (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES platform.tenants(tenant_id) ON DELETE CASCADE,
  customer_id     uuid NOT NULL,
  account_id      uuid NOT NULL REFERENCES bank_accounts(id),
  branch_id       uuid NOT NULL,
  start_serial    integer NOT NULL,
  end_serial      integer NOT NULL,
  leaves_used     integer NOT NULL DEFAULT 0,
  stopped_serials jsonb NOT NULL DEFAULT '[]'::jsonb,
  status          varchar(16) NOT NULL DEFAULT 'REQUESTED',
  requested_at    timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS demand_drafts (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id        uuid NOT NULL REFERENCES platform.tenants(tenant_id) ON DELETE CASCADE,
  customer_id      uuid NOT NULL,
  account_id       uuid NOT NULL REFERENCES bank_accounts(id),
  draft_type       varchar(16) NOT NULL,
  draft_no         varchar(48) NOT NULL,
  beneficiary_name text NOT NULL,
  amount_paise     bigint NOT NULL,
  charges_paise    bigint NOT NULL DEFAULT 0,
  tax_paise        bigint NOT NULL DEFAULT 0,
  payable_location text NOT NULL,
  status           varchar(16) NOT NULL DEFAULT 'REQUESTED',
  created_at       timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS beneficiaries (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id           uuid NOT NULL REFERENCES platform.tenants(tenant_id) ON DELETE CASCADE,
  customer_id         uuid NOT NULL,
  name                text NOT NULL,
  account_number      varchar(32) NOT NULL,
  ifsc                varchar(11) NOT NULL,
  bank_name           text NOT NULL,
  category            varchar(16) NOT NULL,
  daily_limit_paise   bigint NOT NULL DEFAULT 10000000,
  cooling_off_ends_at timestamptz NOT NULL,
  created_at          timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS upi_profiles (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id         uuid NOT NULL REFERENCES platform.tenants(tenant_id) ON DELETE CASCADE,
  customer_id       uuid NOT NULL,
  upi_id            varchar(96) NOT NULL,
  linked_account_id uuid NOT NULL REFERENCES bank_accounts(id),
  enabled           boolean NOT NULL DEFAULT true,
  daily_limit_paise bigint NOT NULL DEFAULT 10000000,
  UNIQUE (tenant_id, upi_id)
);

CREATE TABLE IF NOT EXISTS fastag_wallets (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id         uuid NOT NULL REFERENCES platform.tenants(tenant_id) ON DELETE CASCADE,
  customer_id       uuid NOT NULL,
  linked_account_id uuid NOT NULL REFERENCES bank_accounts(id),
  tag_id            varchar(64) NOT NULL,
  vehicle_number    varchar(24) NOT NULL,
  vehicle_class     varchar(32) NOT NULL,
  balance_paise     bigint NOT NULL DEFAULT 0,
  auto_recharge     boolean NOT NULL DEFAULT false,
  status            varchar(24) NOT NULL DEFAULT 'ACTIVE'
);

CREATE TABLE IF NOT EXISTS approval_requests (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES platform.tenants(tenant_id) ON DELETE CASCADE,
  branch_id       uuid,
  action_type     varchar(48) NOT NULL,
  title           text NOT NULL,
  summary         text,
  amount_paise    bigint,
  entity_type     varchar(48) NOT NULL,
  entity_id       text NOT NULL,
  maker_user_id   text NOT NULL,
  maker_name      text NOT NULL,
  status          varchar(16) NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED')),
  checker_user_id text,
  checker_name    text,
  comment         text,
  sla_hours       integer NOT NULL DEFAULT 24,
  created_at      timestamptz NOT NULL DEFAULT now(),
  decided_at      timestamptz
);

CREATE TABLE IF NOT EXISTS cash_tills (
  id                    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id             uuid NOT NULL REFERENCES platform.tenants(tenant_id) ON DELETE CASCADE,
  branch_id             uuid NOT NULL,
  teller_name           text NOT NULL,
  opening_balance_paise bigint NOT NULL DEFAULT 0,
  receipts_paise        bigint NOT NULL DEFAULT 0,
  payments_paise        bigint NOT NULL DEFAULT 0,
  closing_balance_paise bigint NOT NULL DEFAULT 0,
  denominations         jsonb NOT NULL DEFAULT '{}'::jsonb,
  shortage_excess_paise bigint NOT NULL DEFAULT 0,
  status                varchar(16) NOT NULL DEFAULT 'OPEN',
  updated_at            timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS disputes (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES platform.tenants(tenant_id) ON DELETE CASCADE,
  customer_id     uuid,
  branch_id       uuid,
  case_ref        varchar(48) NOT NULL,
  category        varchar(32) NOT NULL,
  subject         text NOT NULL,
  description     text NOT NULL,
  status          varchar(16) NOT NULL DEFAULT 'OPEN',
  sla_due_date    timestamptz NOT NULL,
  resolution_note text,
  created_at      timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS notifications (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id  uuid REFERENCES platform.tenants(tenant_id) ON DELETE CASCADE,
  user_id    text NOT NULL,
  channel    varchar(24) NOT NULL,
  title      text NOT NULL,
  body       text NOT NULL,
  read       boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS circulars (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id    uuid NOT NULL REFERENCES platform.tenants(tenant_id) ON DELETE CASCADE,
  code         varchar(48) NOT NULL,
  title        text NOT NULL,
  category     varchar(24) NOT NULL,
  published_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS fraud_alerts (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id   uuid NOT NULL REFERENCES platform.tenants(tenant_id) ON DELETE CASCADE,
  severity    varchar(16) NOT NULL CHECK (severity IN ('LOW', 'MEDIUM', 'HIGH')),
  rule        varchar(64) NOT NULL,
  summary     text NOT NULL,
  status      varchar(16) NOT NULL DEFAULT 'OPEN',
  detected_at timestamptz NOT NULL DEFAULT now()
);

-- Enable Row-Level Security on tenant-scoped tables
DO $$
DECLARE
  tbl text;
BEGIN
  FOR tbl IN
    SELECT unnest(ARRAY[
      'account_number_configs','banking_products','account_sequences','bank_accounts',
      'ledger_accounts','journal_entries','journal_lines','deposits','loans','cards',
      'cheque_books','demand_drafts','beneficiaries','upi_profiles','fastag_wallets',
      'approval_requests','cash_tills','disputes','circulars','fraud_alerts'
    ])
  LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', tbl);
    EXECUTE format('DROP POLICY IF EXISTS tenant_isolation ON %I', tbl);
    EXECUTE format(
      'CREATE POLICY tenant_isolation ON %I USING (tenant_id::text = current_setting(''app.tenant_id'', true))',
      tbl
    );
  END LOOP;
END $$;
