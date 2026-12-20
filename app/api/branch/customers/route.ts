import { NextRequest, NextResponse } from "next/server";
import { authorizeApi } from "@/lib/auth/access";
import { withTenant } from "@/lib/db/pool";
import { queryListSchema } from "@/lib/validation";
import { badRequest, problem, validationErrors } from "@/lib/http/problem";

export async function POST(request: NextRequest) {
  const auth = await authorizeApi(request, "tenant.customer.create");
  if (auth.error) return auth.error;

  const session = auth.session;
  const parsed = queryListSchema.safeParse(Object.fromEntries(request.nextUrl.searchParams));
  if (!parsed.success) return badRequest("Invalid query.", validationErrors(parsed.error.issues));

  const { session: s } = auth;
  let branchId: string | null = null;
  if (s.portal === "BRANCH") {
    const own = await withTenant(s.tenantId!, (client) =>
      client.query<{ branch_id: string }>(
        `SELECT branch_id FROM banking.employees
         WHERE tenant_id = $1 AND user_id = $2 LIMIT 1`,
        [s.tenantId, s.userId],
      )
    );
    branchId = own.rows[0]?.branch_id ?? "00000000-0000-0000-0000-000000000000";
  }

  const rows = await withTenant(s.tenantId!, async (client) => {
    const result = await client.query(
      `SELECT c.customer_id, c.customer_no, c.full_name, c.status,
              u.display_name, u.email, u.user_type,
              b.name AS branch
         FROM banking.customers c
         JOIN banking.users u ON u.tenant_id = c.tenant_id AND u.user_id = c.user_id
         LEFT JOIN banking.branches b ON b.tenant_id = c.tenant_id AND b.branch_id = c.primary_branch_id
        WHERE c.tenant_id = $1
          AND ($2::text IS NULL OR c.full_name ILIKE $2 OR c.customer_no ILIKE $2)
          AND ($3::uuid IS NULL OR c.primary_branch_id = $3)
        ORDER BY c.created_at DESC LIMIT $4`,
      [s.tenantId, parsed.data.q ? `%${parsed.data.q}%` : null, branchId, parsed.data.limit],
    );
    return result.rows;
  });

  return NextResponse.json({ items: rows });
}

export async function GET(request: NextRequest) {
  const auth = await authorizeApi(request, "tenant.customer.read");
  if (auth.error) return auth.error;

  const session = auth.session;
  const parsed = queryListSchema.safeParse(Object.fromEntries(request.nextUrl.searchParams));
  if (!parsed.success) return badRequest("Invalid query.", validationErrors(parsed.error.issues));

  const { session: s } = auth;
  let branchId: string | null = null;
  if (s.portal === "BRANCH") {
    const own = await withTenant(s.tenantId!, (client) =>
      client.query<{ branch_id: string }>(
        `SELECT branch_id FROM banking.employees
         WHERE tenant_id = $1 AND user_id = $2 LIMIT 1`,
        [s.tenantId, s.userId],
      )
    );
    branchId = own.rows[0]?.branch_id ?? "00000000-0000-0000-0000-000000000000";
  }

  const rows = await withTenant(s.tenantId!, async (client) => {
    const result = await client.query(
      `SELECT c.customer_id, c.customer_no, c.full_name, c.status,
              u.display_name, u.email, u.user_type,
              b.name AS branch
         FROM banking.customers c
         JOIN banking.users u ON u.tenant_id = c.tenant_id AND u.user_id = c.user_id
         LEFT JOIN banking.branches b ON b.tenant_id = c.tenant_id AND b.branch_id = c.primary_branch_id
        WHERE c.tenant_id = $1
          AND ($2::text IS NULL OR c.full_name ILIKE $2 OR c.customer_no ILIKE $2)
          AND ($3::uuid IS NULL OR c.primary_branch_id = $3)
        ORDER BY c.created_at DESC LIMIT $4`,
      [s.tenantId, parsed.data.q ? `%${parsed.data.q}%` : null, branchId, parsed.data.limit],
    );
    return result.rows;
  });

  return NextResponse.json({ items: rows });
}