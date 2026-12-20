-- BANK APP Phase 1 Foundation Schema
-- Provider-portable PostgreSQL. No financial transactions are implemented in this phase.

CREATE SCHEMA IF NOT EXISTS platform;
CREATE SCHEMA IF NOT EXISTS banking;

CREATE TABLE IF NOT EXISTS platform.tenants (
  tenant_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_code varchar(32) NOT NULL UNIQUE,
  legal_name varchar(200) NOT NULL,
  display_name varchar(120) NOT NULL,
  status varchar(24) NOT NULL DEFAULT 'PROVISIONING'
    CHECK (status IN ('PROVISIONING','ACTIVE','SUSPENDED','OFFBOARDING','ARCHIVED')),
  default_currency varchar(3) NOT NULL DEFAULT 'INR',
  timezone varchar(64) NOT NULL DEFAULT 'Asia/Kolkata',
  branding_json jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS platform.tenant_configs (
  tenant_id uuid NOT NULL REFERENCES platform.tenants(tenant_id) ON DELETE CASCADE,
  config_key varchar(120) NOT NULL,
  config_value_json jsonb NOT NULL,
  version integer NOT NULL DEFAULT 1,
  effective_from timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, config_key, version)
);

CREATE TABLE IF NOT EXISTS platform.tenant_domains (
  domain_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES platform.tenants(tenant_id) ON DELETE CASCADE,
  hostname varchar(253) NOT NULL,
  app_type varchar(32) NOT NULL CHECK (app_type IN ('HEAD_OFFICE','BRANCH','CUSTOMER','PLATFORM')),
  is_primary boolean NOT NULL DEFAULT false,
  UNIQUE (hostname, app_type)
);

CREATE TABLE IF NOT EXISTS platform.platform_users (
  platform_user_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email varchar(254) NOT NULL UNIQUE,
  display_name varchar(120) NOT NULL,
  status varchar(24) NOT NULL DEFAULT 'ACTIVE'
    CHECK (status IN ('INVITED','ACTIVE','SUSPENDED','TERMINATED')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS platform.platform_credentials (
  platform_user_id uuid PRIMARY KEY REFERENCES platform.platform_users(platform_user_id) ON DELETE CASCADE,
  password_hash text NOT NULL,
  password_version integer NOT NULL DEFAULT 1,
  failed_attempts integer NOT NULL DEFAULT 0,
  locked_until timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS platform.platform_sessions (
  session_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  platform_user_id uuid NOT NULL REFERENCES platform.platform_users(platform_user_id) ON DELETE CASCADE,
  token_hash varchar(64) NOT NULL UNIQUE,
  issued_at timestamptz NOT NULL DEFAULT now(),
  last_seen_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  absolute_expires_at timestamptz NOT NULL,
  revoked_at timestamptz,
  ip_hash varchar(64),
  user_agent_hash varchar(64)
);

CREATE TABLE IF NOT EXISTS platform.platform_roles (
  role_code varchar(64) PRIMARY KEY,
  name varchar(120) NOT NULL,
  active boolean NOT NULL DEFAULT true
);

CREATE TABLE IF NOT EXISTS platform.platform_role_permissions (
  role_code varchar(64) NOT NULL REFERENCES platform.platform_roles(role_code) ON DELETE CASCADE,
  permission_code varchar(120) NOT NULL,
  PRIMARY KEY (role_code, permission_code)
);

CREATE TABLE IF NOT EXISTS platform.platform_user_roles (
  platform_user_id uuid NOT NULL REFERENCES platform.platform_users(platform_user_id) ON DELETE CASCADE,
  role_code varchar(64) NOT NULL REFERENCES platform.platform_roles(role_code) ON DELETE CASCADE,
  PRIMARY KEY (platform_user_id, role_code)
);

CREATE TABLE IF NOT EXISTS platform.platform_audit_events (
  event_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id uuid,
  actor_type varchar(24) NOT NULL DEFAULT 'PLATFORM_USER',
  action varchar(120) NOT NULL,
  entity_type varchar(120),
  entity_id varchar(120),
  payload_json jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS banking.users (
  tenant_id uuid NOT NULL REFERENCES platform.tenants(tenant_id) ON DELETE CASCADE,
  user_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_type varchar(24) NOT NULL CHECK (user_type IN ('EMPLOYEE','CUSTOMER')),
  email varchar(254) NOT NULL,
  display_name varchar(120) NOT NULL,
  status varchar(24) NOT NULL DEFAULT 'ACTIVE'
    CHECK (status IN ('INVITED','ACTIVE','SUSPENDED','TERMINATED')),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, email),
  UNIQUE (tenant_id, user_id)
);

CREATE TABLE IF NOT EXISTS banking.credentials (
  tenant_id uuid NOT NULL,
  user_id uuid PRIMARY KEY REFERENCES banking.users(user_id) ON DELETE CASCADE,
  password_hash text NOT NULL,
  password_version integer NOT NULL DEFAULT 1,
  mfa_required boolean NOT NULL DEFAULT false,
  failed_attempts integer NOT NULL DEFAULT 0,
  locked_until timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, user_id),
  FOREIGN KEY (tenant_id, user_id) REFERENCES banking.users(tenant_id, user_id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS banking.sessions (
  tenant_id uuid NOT NULL,
  session_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  portal varchar(32) NOT NULL CHECK (portal IN ('HEAD_OFFICE','BRANCH','CUSTOMER')),
  token_hash varchar(64) NOT NULL UNIQUE,
  issued_at timestamptz NOT NULL DEFAULT now(),
  last_seen_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  absolute_expires_at timestamptz NOT NULL,
  revoked_at timestamptz,
  ip_hash varchar(64),
  user_agent_hash varchar(64),
  FOREIGN KEY (tenant_id, user_id) REFERENCES banking.users(tenant_id, user_id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS banking.permissions (
  permission_code varchar(120) PRIMARY KEY,
  description text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS banking.roles (
  tenant_id uuid NOT NULL REFERENCES platform.tenants(tenant_id) ON DELETE CASCADE,
  role_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code varchar(64) NOT NULL,
  name varchar(120) NOT NULL,
  scope varchar(24) NOT NULL CHECK (scope IN ('PLATFORM','HEAD_OFFICE','BRANCH','CUSTOMER')),
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, code),
  UNIQUE (tenant_id, role_id)
);

CREATE TABLE IF NOT EXISTS banking.role_permissions (
  tenant_id uuid NOT NULL,
  role_id uuid NOT NULL,
  permission_code varchar(120) NOT NULL REFERENCES banking.permissions(permission_code),
  PRIMARY KEY (tenant_id, role_id, permission_code),
  FOREIGN KEY (tenant_id, role_id) REFERENCES banking.roles(tenant_id, role_id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS banking.user_roles (
  tenant_id uuid NOT NULL,
  user_id uuid NOT NULL,
  role_id uuid NOT NULL,
  branch_id uuid,
  effective_from timestamptz NOT NULL DEFAULT now(),
  effective_to timestamptz,
  PRIMARY KEY (tenant_id, user_id, role_id),
  FOREIGN KEY (tenant_id, user_id) REFERENCES banking.users(tenant_id, user_id) ON DELETE CASCADE,
  FOREIGN KEY (tenant_id, role_id) REFERENCES banking.roles(tenant_id, role_id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS banking.departments (
  tenant_id uuid NOT NULL REFERENCES platform.tenants(tenant_id) ON DELETE CASCADE,
  department_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name varchar(120) NOT NULL,
  active boolean NOT NULL DEFAULT true,
  UNIQUE (tenant_id, name),
  UNIQUE (tenant_id, department_id)
);

CREATE TABLE IF NOT EXISTS banking.designations (
  tenant_id uuid NOT NULL REFERENCES platform.tenants(tenant_id) ON DELETE CASCADE,
  designation_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  department_id uuid NOT NULL,
  title varchar(160) NOT NULL,
  level integer NOT NULL DEFAULT 1,
  active boolean NOT NULL DEFAULT true,
  UNIQUE (tenant_id, designation_id),
  UNIQUE (tenant_id, department_id, title),
  FOREIGN KEY (tenant_id, department_id) REFERENCES banking.departments(tenant_id, department_id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS banking.branches (
  tenant_id uuid NOT NULL REFERENCES platform.tenants(tenant_id) ON DELETE CASCADE,
  branch_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  branch_code varchar(16) NOT NULL,
  ifsc varchar(11) NOT NULL,
  name varchar(160) NOT NULL,
  city varchar(120) NOT NULL DEFAULT 'Mumbai',
  status varchar(24) NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('DRAFT','ACTIVE','CLOSED')),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, branch_id),
  UNIQUE (tenant_id, branch_code),
  UNIQUE (tenant_id, ifsc)
);

CREATE TABLE IF NOT EXISTS banking.employees (
  tenant_id uuid NOT NULL,
  employee_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_no varchar(40) NOT NULL,
  user_id uuid NOT NULL,
  branch_id uuid,
  department_id uuid,
  designation_id uuid,
  status varchar(24) NOT NULL DEFAULT 'ACTIVE'
    CHECK (status IN ('INVITED','ACTIVE','SUSPENDED','TERMINATED')),
  joining_date date NOT NULL DEFAULT CURRENT_DATE,
  signature_serial_no varchar(80),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, employee_no),
  UNIQUE (tenant_id, user_id),
  FOREIGN KEY (tenant_id, user_id) REFERENCES banking.users(tenant_id, user_id) ON DELETE CASCADE,
  FOREIGN KEY (tenant_id, branch_id) REFERENCES banking.branches(tenant_id, branch_id),
  FOREIGN KEY (tenant_id, department_id) REFERENCES banking.departments(tenant_id, department_id),
  FOREIGN KEY (tenant_id, designation_id) REFERENCES banking.designations(tenant_id, designation_id)
);

CREATE TABLE IF NOT EXISTS banking.customers (
  tenant_id uuid NOT NULL,
  customer_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_no varchar(40) NOT NULL,
  user_id uuid,
  primary_branch_id uuid,
  customer_type varchar(24) NOT NULL CHECK (customer_type IN ('INDIVIDUAL','BUSINESS','JOINT','MINOR')),
  full_name varchar(200) NOT NULL,
  status varchar(24) NOT NULL DEFAULT 'ACTIVE'
    CHECK (status IN ('ACTIVE','KYC_PENDING','SUSPENDED','CLOSED')),
  is_synthetic boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, customer_no),
  UNIQUE (tenant_id, user_id),
  FOREIGN KEY (tenant_id, user_id) REFERENCES banking.users(tenant_id, user_id) ON DELETE SET NULL,
  FOREIGN KEY (tenant_id, primary_branch_id) REFERENCES banking.branches(tenant_id, branch_id)
);

CREATE TABLE IF NOT EXISTS banking.audit_events (
  tenant_id uuid NOT NULL,
  event_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_type varchar(24) NOT NULL,
  actor_id uuid,
  action varchar(120) NOT NULL,
  entity_type varchar(120),
  entity_id varchar(120),
  payload_json jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (tenant_id) REFERENCES platform.tenants(tenant_id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS banking.outbox_events (
  event_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES platform.tenants(tenant_id) ON DELETE CASCADE,
  aggregate_type varchar(120) NOT NULL,
  aggregate_id varchar(120) NOT NULL,
  event_type varchar(120) NOT NULL,
  payload_json jsonb NOT NULL DEFAULT '{}'::jsonb,
  status varchar(24) NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING','PUBLISHED','FAILED')),
  available_at timestamptz NOT NULL DEFAULT now(),
  published_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_users_tenant_type ON banking.users(tenant_id, user_type);
CREATE INDEX IF NOT EXISTS idx_sessions_user ON banking.sessions(tenant_id, user_id, expires_at);
CREATE INDEX IF NOT EXISTS idx_user_roles_user ON banking.user_roles(tenant_id, user_id);
CREATE INDEX IF NOT EXISTS idx_employees_branch ON banking.employees(tenant_id, branch_id);
CREATE INDEX IF NOT EXISTS idx_customers_branch ON banking.customers(tenant_id, primary_branch_id);
CREATE INDEX IF NOT EXISTS idx_audit_created ON banking.audit_events(tenant_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_outbox_status ON banking.outbox_events(status, available_at);
CREATE INDEX IF NOT EXISTS idx_platform_sessions_user ON platform.platform_sessions(platform_user_id, expires_at);

DO $$
DECLARE
  t text;
BEGIN
  FOR t IN SELECT unnest(ARRAY[
    'users','credentials','sessions','roles','role_permissions','user_roles',
    'departments','designations','branches','employees','customers','audit_events','outbox_events'
  ]) LOOP
    EXECUTE format('ALTER TABLE banking.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE banking.%I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('DROP POLICY IF EXISTS tenant_isolation ON banking.%I', t);
    EXECUTE format($p$
      CREATE POLICY tenant_isolation ON banking.%I
      USING (tenant_id = nullif(current_setting('app.tenant_id', true), '')::uuid)
      WITH CHECK (tenant_id = nullif(current_setting('app.tenant_id', true), '')::uuid)
    $p$, t);
  END LOOP;
END $$;

CREATE OR REPLACE FUNCTION platform.prevent_audit_mutation() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'platform audit events are append-only';
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_platform_audit_immutable ON platform.platform_audit_events;
CREATE TRIGGER trg_platform_audit_immutable
BEFORE UPDATE OR DELETE ON platform.platform_audit_events
FOR EACH ROW EXECUTE FUNCTION platform.prevent_audit_mutation();
