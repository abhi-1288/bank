import { NextRequest, NextResponse } from "next/server";
import { authorizeApi } from "@/lib/auth/access";
import { withTenant } from "@/lib/db/pool";
import { badRequest, validationErrors } from "@/lib/http/problem";
import { queryListSchema } from "@/lib/validation";

export async function POST(request: NextRequest) {
  const auth = await authorizeApi(request, "tenant.employee.create");
  if (auth.error) return auth.error;

  const session = auth.session;
  const parsed = queryListSchema.safeParse(Object.fromEntries(request.nextUrl.searchParams));
  if (!parsed.success) return badRequest("Invalid query.", validationErrors(parsed.error.issues));

  const { session: s } = auth;
  const rows = await withTenant(s.tenantId!, async (client) => {
    const result = await client.query(
      `SELECT e.employee_id, e.employee_no, e.status, e.joining_date,
              u.display_name, u.email, u.user_type,
              d.name AS department, ds.title AS designation, b.name AS branch
         FROM banking.employees e
         JOIN banking.users u ON u.tenant_id = e.tenant_id AND u.user_id = e.user_id
         LEFT JOIN banking.departments d ON d.tenant_id = e.tenant_id AND d.department_id = e.department_id
         LEFT JOIN banking.designations ds ON ds.tenant_id = e.tenant_id AND ds.designation_id = e.designation_id
         LEFT JOIN banking.branches b ON b.tenant_id = e.tenant_id AND b.branch_id = e.branch_id
        WHERE e.tenant_id = $1
        ORDER BY e.created_at DESC LIMIT $2`,
      [s.tenantId, parsed.data.limit ?? 25],
    );
    return result.rows;
  });

  return NextResponse.json({ items: rows });
}

export async function GET(request: NextRequest) {
  const auth = await authorizeApi(request, "tenant.employee.read");
  if (auth.error) return auth.error;

  const session = auth.session;
  const parsed = queryListSchema.safeParse(Object.fromEntries(request.nextUrl.searchParams));
  if (!parsed.success) return badRequest("Invalid query.", validationErrors(parsed.error.issues));

  const { session: s } = auth;
  const rows = await withTenant(s.tenantId!, async (client) => {
    let branchId: string | null = null;
    if (s.portal === "BRANCH") {
      const own = await client.query<{ branch_id: string }>(
        `SELECT branch_id FROM banking.employees WHERE tenant_id = $1 AND user_id = $2 LIMIT 1`,
        [s.tenantId, s.userId],
      );
      branchId = own.rows[0]?.branch_id ?? "00000000-0000-0000-0000-000000000000";
    }
    const result = await client.query(
      `SELECT e.employee_id, e.employee_no, e.status, e.joining_date,
              u.display_name, u.email, u.user_type,
              d.name AS department, ds.title AS designation, b.name AS branch
         FROM banking.employees e
         JOIN banking.users u ON u.tenant_id = e.tenant_id AND u.user_id = e.user_id
         LEFT JOIN banking.departments d ON d.tenant_id = e.tenant_id AND d.department_id = e.department_id
         LEFT JOIN banking.designations ds ON ds.tenant_id = e.tenant_id AND ds.designation_id = e.designation_id
         LEFT JOIN banking.branches b ON b.tenant_id = e.tenant_id AND b.branch_id = e.branch_id
        WHERE e.tenant_id = $1
          AND ($2::text IS NULL OR u.display_name ILIKE $2 OR u.email ILIKE $2 OR e.employee_no ILIKE $2)
          AND ($3::uuid IS NULL OR e.branch_id = $3)
        ORDER BY e.created_at DESC LIMIT $4`,
      [s.tenantId, parsed.data.q ? `%${parsed.data.q}%` : null, branchId, parsed.data.limit],
    );
    return result.rows;
  });

  return NextResponse.json({ items: rows });
}