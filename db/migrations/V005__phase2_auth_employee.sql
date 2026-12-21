-- BANK APP Phase 2 auth/employee foundation.
-- Adds human-readable device labels to sessions and indexes authentication audit lookups.

ALTER TABLE banking.sessions
  ADD COLUMN IF NOT EXISTS device_label varchar(120);

ALTER TABLE platform.platform_sessions
  ADD COLUMN IF NOT EXISTS device_label varchar(120);

CREATE INDEX IF NOT EXISTS idx_banking_sessions_device ON banking.sessions (tenant_id, user_id, issued_at DESC);
CREATE INDEX IF NOT EXISTS idx_platform_sessions_device ON platform.platform_sessions (platform_user_id, issued_at DESC);
CREATE INDEX IF NOT EXISTS idx_banking_audit_actor_action
  ON banking.audit_events (tenant_id, actor_id, action, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_platform_audit_actor_action
  ON platform.platform_audit_events (actor_id, action, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_employee_transfers_tenant_employee
  ON banking.employee_transfers (tenant_id, employee_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_employee_promotions_tenant_employee
  ON banking.employee_promotions (tenant_id, employee_id, created_at DESC);
