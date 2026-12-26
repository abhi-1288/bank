-- V010__customer_service_requests.sql
-- Customer-submitted service requests and branch forward -> verify -> approve workflow.

ALTER TABLE banking.service_requests
  ADD COLUMN IF NOT EXISTS requested_by varchar(16) NOT NULL DEFAULT 'EMPLOYEE',
  ADD COLUMN IF NOT EXISTS forward_note text,
  ADD COLUMN IF NOT EXISTS forwarded_by_name text,
  ADD COLUMN IF NOT EXISTS forwarded_at timestamptz,
  ADD COLUMN IF NOT EXISTS verified_by_name text,
  ADD COLUMN IF NOT EXISTS verified_at timestamptz,
  ADD COLUMN IF NOT EXISTS verification_note text,
  ADD COLUMN IF NOT EXISTS approved_by_name text,
  ADD COLUMN IF NOT EXISTS approved_at timestamptz,
  ADD COLUMN IF NOT EXISTS approval_note text;

ALTER TABLE banking.service_requests
  DROP CONSTRAINT IF EXISTS service_requests_status_check;

ALTER TABLE banking.service_requests
  ADD CONSTRAINT service_requests_status_check
  CHECK (status IN ('OPEN', 'PENDING_VERIFICATION', 'VERIFIED', 'IN_PROGRESS', 'APPROVED', 'RESOLVED', 'CLOSED', 'REJECTED'));

ALTER TABLE banking.service_requests
  DROP CONSTRAINT IF EXISTS service_requests_requested_by_check;

ALTER TABLE banking.service_requests
  ADD CONSTRAINT service_requests_requested_by_check
  CHECK (requested_by IN ('CUSTOMER', 'EMPLOYEE'));

CREATE INDEX IF NOT EXISTS idx_service_requests_status
  ON banking.service_requests (tenant_id, status, created_at DESC);
