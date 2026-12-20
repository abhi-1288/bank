import "server-only";
import { query, withTenant } from "@/lib/db/pool";

export interface PlatformCountRow {
  total: string;
  active: string;
}

export interface TenantCountRow {
  branches: string;
  employees: string;
  customers: string;
}

export async function getPlatformOverview() {
  const result = await query<PlatformCountRow>(
    `SELECT
       (SELECT count(*) FROM platform.tenants)::text AS total,
       (SELECT count(*) FROM platform.tenants WHERE status = 'ACTIVE')::text AS active`,
  );
  const tenants = await query(
    `SELECT tenant_id, tenant_code, display_name, status, default_currency, created_at
       FROM platform.tenants ORDER BY created_at DESC LIMIT 6`,
  );
  return {
    total: Number(result.rows[0]?.total ?? 0),
    active: Number(result.rows[0]?.active ?? 0),
    tenants: tenants.rows,
  };
}

export async function getTenantOverview(tenantId: string, branchId: string | null = null) {
  return withTenant(tenantId, async (client) => {
    const result = await client.query<TenantCountRow>(
      `SELECT
         (SELECT count(*) FROM banking.branches WHERE tenant_id = $1 AND ($2::uuid IS NULL OR branch_id = $2))::text AS branches,
         (SELECT count(*) FROM banking.employees WHERE tenant_id = $1 AND ($2::uuid IS NULL OR branch_id = $2))::text AS employees,
         (SELECT count(*) FROM banking.customers WHERE tenant_id = $1 AND ($2::uuid IS NULL OR primary_branch_id = $2))::text AS customers`,
      [tenantId, branchId],
    );
    return {
      branches: Number(result.rows[0]?.branches ?? 0),
      employees: Number(result.rows[0]?.employees ?? 0),
      customers: Number(result.rows[0]?.customers ?? 0),
    };
  });
}

export async function listBranches(tenantId: string, search = "") {
  return withTenant(tenantId, (client) =>
    client
      .query(
        `SELECT branch_id, branch_code, name, city, status FROM banking.branches
          WHERE tenant_id = $1 AND ($2::text = '' OR name ILIKE $2 OR branch_code ILIKE $2 OR city ILIKE $2)
          ORDER BY name LIMIT 100`,
        [tenantId, search ? `%${search}%` : ""],
      )
      .then((r) => r.rows),
  );
}

export async function listEmployees(tenantId: string, search = "", branchId: string | null = null) {
  return withTenant(tenantId, (client) =>
    client
      .query(
        `SELECT e.employee_id, e.employee_no, e.status, u.display_name, u.email,
                d.name AS department, ds.title AS designation, b.name AS branch
           FROM banking.employees e
           JOIN banking.users u ON u.tenant_id = e.tenant_id AND u.user_id = e.user_id
           LEFT JOIN banking.departments d ON d.tenant_id = e.tenant_id AND d.department_id = e.department_id
           LEFT JOIN banking.designations ds ON ds.tenant_id = e.tenant_id AND ds.designation_id = e.designation_id
           LEFT JOIN banking.branches b ON b.tenant_id = e.tenant_id AND b.branch_id = e.branch_id
          WHERE e.tenant_id = $1 AND ($2::text = '' OR u.display_name ILIKE $2 OR u.email ILIKE $2 OR e.employee_no ILIKE $2)
            AND ($3::uuid IS NULL OR e.branch_id = $3)
          ORDER BY e.created_at DESC LIMIT 100`,
        [tenantId, search ? `%${search}%` : "", branchId],
      )
      .then((r) => r.rows),
  );
}

export async function listCustomers(
  tenantId: string,
  search = "",
  branchId: string | null = null,
  customerId: string | null = null,
) {
  return withTenant(tenantId, (client) =>
    client
      .query(
        `SELECT c.customer_id, c.customer_no, c.full_name, c.customer_type, c.status, c.is_synthetic, b.name AS branch
           FROM banking.customers c
           LEFT JOIN banking.branches b ON b.tenant_id = c.tenant_id AND b.branch_id = c.primary_branch_id
          WHERE c.tenant_id = $1
            AND ($2::text = '' OR c.full_name ILIKE $2 OR c.customer_no ILIKE $2)
            AND ($3::uuid IS NULL OR c.primary_branch_id = $3)
            AND ($4::uuid IS NULL OR c.customer_id = $4)
          ORDER BY c.created_at DESC LIMIT 100`,
        [tenantId, search ? `%${search}%` : "", branchId, customerId],
      )
      .then((r) => r.rows),
  );
}

export async function getMyBranchId(tenantId: string, userId: string): Promise<string | null> {
  return withTenant(tenantId, (client) =>
    client
      .query<{ branch_id: string }>(
        `SELECT branch_id FROM banking.employees WHERE tenant_id = $1 AND user_id = $2 LIMIT 1`,
        [tenantId, userId],
      )
      .then((r) => r.rows[0]?.branch_id ?? null),
  );
}

export async function getMyCustomerId(tenantId: string, userId: string): Promise<string | null> {
  return withTenant(tenantId, (client) =>
    client
      .query<{ customer_id: string }>(
        `SELECT customer_id FROM banking.customers WHERE tenant_id = $1 AND user_id = $2 LIMIT 1`,
        [tenantId, userId],
      )
      .then((r) => r.rows[0]?.customer_id ?? null),
  );
}

export async function getCustomerProfile(tenantId: string, userId: string) {
  return withTenant(tenantId, (client) =>
    client
      .query(
        `SELECT c.customer_id, c.customer_no, c.full_name, c.customer_type, c.status, c.is_synthetic,
                u.email, b.name AS branch, b.branch_code
           FROM banking.customers c
           JOIN banking.users u ON u.tenant_id = c.tenant_id AND u.user_id = c.user_id
           LEFT JOIN banking.branches b ON b.tenant_id = c.tenant_id AND b.branch_id = c.primary_branch_id
          WHERE c.tenant_id = $1 AND c.user_id = $2 LIMIT 1`,
        [tenantId, userId],
      )
      .then((r) => r.rows[0] ?? null),
  );
}
