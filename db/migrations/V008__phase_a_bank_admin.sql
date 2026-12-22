-- Phase A: Bank Admin operations on real PostgreSQL data.
-- Extends branch/employee records with operational fields and status support,
-- and adds indexes for dashboard aggregates and activity history.

ALTER TABLE banking.branches
  ADD COLUMN IF NOT EXISTS address text,
  ADD COLUMN IF NOT EXISTS state varchar(80),
  ADD COLUMN IF NOT EXISTS pin_code varchar(12),
  ADD COLUMN IF NOT EXISTS contact_phone varchar(24),
  ADD COLUMN IF NOT EXISTS contact_email varchar(254),
  ADD COLUMN IF NOT EXISTS opening_date date NOT NULL DEFAULT CURRENT_DATE,
  ADD COLUMN IF NOT EXISTS manager_name varchar(120),
  ADD COLUMN IF NOT EXISTS manager_user_id uuid,
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

ALTER TABLE banking.branches DROP CONSTRAINT IF EXISTS branches_status_check;
ALTER TABLE banking.branches
  ADD CONSTRAINT branches_status_check
  CHECK (status IN ('DRAFT', 'ACTIVE', 'SUSPENDED', 'CLOSED'));

ALTER TABLE banking.users
  ADD COLUMN IF NOT EXISTS mobile varchar(24),
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

ALTER TABLE banking.employees
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

CREATE UNIQUE INDEX IF NOT EXISTS uq_employees_tenant_signature_serial
  ON banking.employees (tenant_id, signature_serial_no) WHERE signature_serial_no IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_branches_tenant_status ON banking.branches (tenant_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_employees_tenant_branch ON banking.employees (tenant_id, branch_id, status);
CREATE INDEX IF NOT EXISTS idx_audit_events_tenant_created ON banking.audit_events (tenant_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_approval_requests_tenant_status ON public.approval_requests (tenant_id, status, created_at DESC);
