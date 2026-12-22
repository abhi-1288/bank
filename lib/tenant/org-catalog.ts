import "server-only";
import type { PoolClient } from "pg";

/** Standard bank departments and designations, seeded idempotently per tenant. */
const DEPARTMENTS = [
  "Administration",
  "Operations",
  "Retail Banking",
  "Loans & Credit",
  "Treasury",
  "Compliance & Risk",
  "Human Resources",
  "IT & Digital",
  "Customer Service",
  "Audit",
] as const;

const DESIGNATIONS: Array<{ title: string; department: string; level: number }> = [
  { title: "Bank Administrator", department: "Administration", level: 6 },
  { title: "Branch Manager", department: "Operations", level: 5 },
  { title: "Assistant Branch Manager", department: "Operations", level: 4 },
  { title: "Senior Teller", department: "Operations", level: 2 },
  { title: "Teller", department: "Operations", level: 1 },
  { title: "Cashier", department: "Operations", level: 1 },
  { title: "Relationship Manager", department: "Retail Banking", level: 3 },
  { title: "Loan Officer", department: "Loans & Credit", level: 3 },
  { title: "Credit Analyst", department: "Loans & Credit", level: 3 },
  { title: "Treasury Officer", department: "Treasury", level: 3 },
  { title: "KYC Officer", department: "Compliance & Risk", level: 3 },
  { title: "Compliance Officer", department: "Compliance & Risk", level: 4 },
  { title: "HR Manager", department: "Human Resources", level: 4 },
  { title: "IT Officer", department: "IT & Digital", level: 3 },
  { title: "Customer Service Officer", department: "Customer Service", level: 2 },
  { title: "Internal Auditor", department: "Audit", level: 4 },
];

/** Safe to call inside any tenant transaction; makes employee forms usable on existing banks. */
export async function ensureOrgCatalog(client: PoolClient, tenantId: string): Promise<void> {
  for (const name of DEPARTMENTS) {
    await client.query(
      `INSERT INTO banking.departments (tenant_id, name) VALUES ($1, $2)
       ON CONFLICT (tenant_id, name) DO NOTHING`,
      [tenantId, name],
    );
  }
  for (const item of DESIGNATIONS) {
    const dept = await client.query<{ department_id: string }>(
      `SELECT department_id FROM banking.departments WHERE tenant_id = $1 AND name = $2`,
      [tenantId, item.department],
    );
    const departmentId = dept.rows[0]?.department_id;
    if (!departmentId) continue;
    await client.query(
      `INSERT INTO banking.designations (tenant_id, department_id, title, level)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (tenant_id, department_id, title) DO NOTHING`,
      [tenantId, departmentId, item.title, item.level],
    );
  }
}

export async function listOrgCatalog(client: PoolClient, tenantId: string) {
  await ensureOrgCatalog(client, tenantId);
  const [departments, designations, roles] = await Promise.all([
    client.query<{ name: string }>(
      `SELECT name FROM banking.departments WHERE tenant_id = $1 AND active = true ORDER BY name`,
      [tenantId],
    ),
    client.query<{ title: string; department: string; level: number }>(
      `SELECT d.title, dep.name AS department, d.level
         FROM banking.designations d
         JOIN banking.departments dep ON dep.tenant_id = d.tenant_id AND dep.department_id = d.department_id
        WHERE d.tenant_id = $1 AND d.active = true
        ORDER BY d.level DESC, d.title`,
      [tenantId],
    ),
    client.query<{ code: string; name: string; scope: string }>(
      `SELECT code, name, scope FROM banking.roles WHERE tenant_id = $1 AND active = true ORDER BY code`,
      [tenantId],
    ),
  ]);
  return {
    departments: departments.rows.map((r) => r.name),
    designations: designations.rows,
    roles: roles.rows,
  };
}
