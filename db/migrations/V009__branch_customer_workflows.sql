-- V009__branch_customer_workflows.sql
-- Complete branch customer onboarding, KYC verification, private document storage,
-- account opening maker-checker fields, and customer service requests.
-- Idempotent and safe whether V001 or V003 created banking.customers first.

ALTER TABLE banking.customers
  ADD COLUMN IF NOT EXISTS dob date,
  ADD COLUMN IF NOT EXISTS gender varchar(24),
  ADD COLUMN IF NOT EXISTS nationality varchar(64) DEFAULT 'Indian',
  ADD COLUMN IF NOT EXISTS category varchar(48) DEFAULT 'General',
  ADD COLUMN IF NOT EXISTS residential_address text,
  ADD COLUMN IF NOT EXISTS permanent_address text,
  ADD COLUMN IF NOT EXISTS city varchar(100),
  ADD COLUMN IF NOT EXISTS district varchar(100),
  ADD COLUMN IF NOT EXISTS state varchar(100),
  ADD COLUMN IF NOT EXISTS pin_code varchar(12),
  ADD COLUMN IF NOT EXISTS occupation varchar(120),
  ADD COLUMN IF NOT EXISTS annual_income_paise bigint NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS pan_masked varchar(24),
  ADD COLUMN IF NOT EXISTS pan_hash varchar(64),
  ADD COLUMN IF NOT EXISTS kyc_status varchar(24) NOT NULL DEFAULT 'PENDING',
  ADD COLUMN IF NOT EXISTS risk_class varchar(16) NOT NULL DEFAULT 'LOW',
  ADD COLUMN IF NOT EXISTS signature_serial_no varchar(64),
  ADD COLUMN IF NOT EXISTS photo_object_key text,
  ADD COLUMN IF NOT EXISTS signature_object_key text,
  ADD COLUMN IF NOT EXISTS nominee_name text,
  ADD COLUMN IF NOT EXISTS nominee_relation varchar(64),
  ADD COLUMN IF NOT EXISTS nominee_dob date,
  ADD COLUMN IF NOT EXISTS nominee_address text,
  ADD COLUMN IF NOT EXISTS kyc_submitted_at timestamptz,
  ADD COLUMN IF NOT EXISTS kyc_verified_at timestamptz,
  ADD COLUMN IF NOT EXISTS created_by text,
  ADD COLUMN IF NOT EXISTS approved_by text,
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
     WHERE conrelid = 'banking.customers'::regclass
       AND conname = 'customers_kyc_status_check'
  ) THEN
    ALTER TABLE banking.customers
      ADD CONSTRAINT customers_kyc_status_check
      CHECK (kyc_status IN ('PENDING', 'SUBMITTED', 'VERIFIED', 'REJECTED'));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
     WHERE conrelid = 'banking.customers'::regclass
       AND conname = 'customers_risk_class_check'
  ) THEN
    ALTER TABLE banking.customers
      ADD CONSTRAINT customers_risk_class_check
      CHECK (risk_class IN ('LOW', 'MEDIUM', 'HIGH'));
  END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS uq_customers_tenant_signature_serial
  ON banking.customers (tenant_id, signature_serial_no)
  WHERE signature_serial_no IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uq_customers_tenant_pan_hash
  ON banking.customers (tenant_id, pan_hash)
  WHERE pan_hash IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_customers_tenant_mobile
  ON banking.customers (tenant_id, mobile)
  WHERE mobile IS NOT NULL AND mobile <> '';

CREATE TABLE IF NOT EXISTS banking.customer_documents (
  document_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES platform.tenants(tenant_id) ON DELETE CASCADE,
  customer_id uuid NOT NULL REFERENCES banking.customers(customer_id) ON DELETE CASCADE,
  document_type varchar(48) NOT NULL,
  document_ref_mask varchar(48),
  storage_key text NOT NULL,
  mime_type varchar(80) NOT NULL,
  size_bytes bigint NOT NULL DEFAULT 0,
  verification_status varchar(24) NOT NULL DEFAULT 'PENDING'
    CHECK (verification_status IN ('PENDING', 'VERIFIED', 'REJECTED')),
  verified_by text,
  uploaded_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE banking.customer_documents
  ADD COLUMN IF NOT EXISTS content_bytes bytea,
  ADD COLUMN IF NOT EXISTS original_filename text,
  ADD COLUMN IF NOT EXISTS uploaded_by text,
  ADD COLUMN IF NOT EXISTS rejection_reason text,
  ADD COLUMN IF NOT EXISTS verified_at timestamptz;

CREATE INDEX IF NOT EXISTS idx_customer_documents_customer
  ON banking.customer_documents (tenant_id, customer_id, uploaded_at DESC);

ALTER TABLE public.bank_accounts
  ADD COLUMN IF NOT EXISTS nominee_name text,
  ADD COLUMN IF NOT EXISTS nominee_relation varchar(64),
  ADD COLUMN IF NOT EXISTS nominee_dob date,
  ADD COLUMN IF NOT EXISTS nominee_address text,
  ADD COLUMN IF NOT EXISTS opening_deposit_paise bigint NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS created_by text,
  ADD COLUMN IF NOT EXISTS approved_by text,
  ADD COLUMN IF NOT EXISTS approved_at timestamptz;

ALTER TABLE public.approval_requests
  ADD COLUMN IF NOT EXISTS payload_json jsonb NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

CREATE TABLE IF NOT EXISTS banking.service_requests (
  request_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES platform.tenants(tenant_id) ON DELETE CASCADE,
  customer_id uuid NOT NULL REFERENCES banking.customers(customer_id) ON DELETE CASCADE,
  account_id uuid REFERENCES public.bank_accounts(id) ON DELETE SET NULL,
  branch_id uuid REFERENCES banking.branches(branch_id) ON DELETE SET NULL,
  request_ref varchar(40) NOT NULL,
  category varchar(48) NOT NULL,
  subject varchar(200) NOT NULL,
  description text NOT NULL,
  priority varchar(16) NOT NULL DEFAULT 'NORMAL' CHECK (priority IN ('LOW', 'NORMAL', 'HIGH', 'URGENT')),
  status varchar(24) NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED', 'REJECTED')),
  created_by_user_id uuid,
  created_by_name text,
  assigned_to_name text,
  resolution_note text,
  resolved_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, request_ref)
);

CREATE INDEX IF NOT EXISTS idx_service_requests_branch
  ON banking.service_requests (tenant_id, branch_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_service_requests_customer
  ON banking.service_requests (tenant_id, customer_id, created_at DESC);

ALTER TABLE banking.customer_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE banking.customer_documents FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation ON banking.customer_documents;
CREATE POLICY tenant_isolation ON banking.customer_documents
  USING (tenant_id = nullif(current_setting('app.tenant_id', true), '')::uuid)
  WITH CHECK (tenant_id = nullif(current_setting('app.tenant_id', true), '')::uuid);

ALTER TABLE banking.service_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE banking.service_requests FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation ON banking.service_requests;
CREATE POLICY tenant_isolation ON banking.service_requests
  USING (tenant_id = nullif(current_setting('app.tenant_id', true), '')::uuid)
  WITH CHECK (tenant_id = nullif(current_setting('app.tenant_id', true), '')::uuid);
