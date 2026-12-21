-- BANK APP Phase 1 foundation fixes.
-- 1. Allow the Bank Administrator role and session portal used by the 5-portal sandbox.
-- 2. Make RLS consistently enforced (including FORCE) on every tenant-owned table.

DO $$
DECLARE
  constraint_name text;
BEGIN
  FOR constraint_name IN
    SELECT conname
      FROM pg_constraint
     WHERE conrelid = 'banking.roles'::regclass
       AND contype = 'c'
       AND pg_get_constraintdef(oid) ILIKE '%scope%'
  LOOP
    EXECUTE format('ALTER TABLE banking.roles DROP CONSTRAINT %I', constraint_name);
  END LOOP;

  FOR constraint_name IN
    SELECT conname
      FROM pg_constraint
     WHERE conrelid = 'banking.sessions'::regclass
       AND contype = 'c'
       AND pg_get_constraintdef(oid) ILIKE '%portal%'
  LOOP
    EXECUTE format('ALTER TABLE banking.sessions DROP CONSTRAINT %I', constraint_name);
  END LOOP;
END $$;

ALTER TABLE banking.roles
  ADD CONSTRAINT roles_scope_check
  CHECK (scope IN ('PLATFORM', 'BANK_ADMIN', 'HEAD_OFFICE', 'BRANCH', 'CUSTOMER'));

ALTER TABLE banking.sessions
  ADD CONSTRAINT sessions_portal_check
  CHECK (portal IN ('PLATFORM', 'BANK_ADMIN', 'HEAD_OFFICE', 'BRANCH', 'CUSTOMER'));

DO $$
DECLARE
  schema_name text;
  table_name text;
  qualified text;
BEGIN
  FOR schema_name, table_name IN
    SELECT s.schema_name, s.table_name
      FROM (VALUES
        ('banking', 'users'),
        ('banking', 'credentials'),
        ('banking', 'sessions'),
        ('banking', 'roles'),
        ('banking', 'role_permissions'),
        ('banking', 'user_roles'),
        ('banking', 'departments'),
        ('banking', 'designations'),
        ('banking', 'branches'),
        ('banking', 'employees'),
        ('banking', 'customers'),
        ('banking', 'audit_events'),
        ('banking', 'outbox_events'),
        ('banking', 'employee_transfers'),
        ('banking', 'employee_promotions'),
        ('banking', 'customer_documents'),
        ('banking', 'standing_instructions'),
        ('banking', 'audit_logs'),
        ('public', 'account_number_configs'),
        ('public', 'banking_products'),
        ('public', 'account_sequences'),
        ('public', 'bank_accounts'),
        ('public', 'ledger_accounts'),
        ('public', 'journal_entries'),
        ('public', 'journal_lines'),
        ('public', 'deposits'),
        ('public', 'loans'),
        ('public', 'cards'),
        ('public', 'cheque_books'),
        ('public', 'demand_drafts'),
        ('public', 'beneficiaries'),
        ('public', 'upi_profiles'),
        ('public', 'fastag_wallets'),
        ('public', 'approval_requests'),
        ('public', 'cash_tills'),
        ('public', 'disputes'),
        ('public', 'notifications'),
        ('public', 'circulars'),
        ('public', 'fraud_alerts')
      ) AS s(schema_name, table_name)
  LOOP
    qualified := format('%I.%I', schema_name, table_name);
    IF to_regclass(qualified) IS NOT NULL THEN
      EXECUTE format('ALTER TABLE %s ENABLE ROW LEVEL SECURITY', qualified);
      EXECUTE format('ALTER TABLE %s FORCE ROW LEVEL SECURITY', qualified);
      EXECUTE format('DROP POLICY IF EXISTS tenant_isolation ON %s', qualified);
      EXECUTE format(
        'CREATE POLICY tenant_isolation ON %s USING (tenant_id = nullif(current_setting(''app.tenant_id'', true), '''')::uuid) WITH CHECK (tenant_id = nullif(current_setting(''app.tenant_id'', true), '''')::uuid)',
        qualified
      );
    END IF;
  END LOOP;
END $$;
