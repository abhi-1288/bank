import { NextRequest, NextResponse } from "next/server";
import { authorizeApi } from "@/lib/auth/access";
import { withTenant } from "@/lib/db/pool";
import { badRequest, validationErrors } from "@/lib/http/problem";
import { queryListSchema } from "@/lib/validation";

export async function GET(request: NextRequest) {
  const auth = await authorizeApi(request, "tenant.customer.read");
  if (auth.error) return auth.error;
  const parsed = queryListSchema.safeParse(Object.fromEntries(request.nextUrl.searchParams));
  if (!parsed.success) return badRequest("Invalid query.", validationErrors(parsed.error.issues));

  const { session } = auth;
  const rows = await withTenant(session.tenantId!, async (client) => {
    let branchId: string | null = null;
    let customerId: string | null = null;
    if (session.portal === "BRANCH") {
      const own = await client.query<{ branch_id: string }>(
        `SELECT branch_id FROM banking.employees WHERE tenant_id = $1 AND user_id = $2 LIMIT 1`,
        [session.tenantId, session.userId],
      );
      branchId = own.rows[0]?.branch_id ?? "00000000-0000-0000-0000-000000000000";
    }
    if (session.portal === "CUSTOMER") {
      const own = await client.query<{ customer_id: string }>(
        `SELECT customer_id FROM banking.customers WHERE tenant_id = $1 AND user_id = $2 LIMIT 1`,
        [session.tenantId, session.userId],
      );
      customerId = own.rows[0]?.customer_id ?? "00000000-0000-0000-0000-000000000000";
    }
    const result = await client.query(
      `SELECT c.customer_id, c.customer_no, c.customer_type, c.status, c.full_name, c.is_synthetic,
              b.name AS branch
         FROM banking.customers c
         LEFT JOIN banking.branches b ON b.tenant_id = c.tenant_id AND b.branch_id = c.primary_branch_id
        WHERE c.tenant_id = $1
          AND ($2::text IS NULL OR c.full_name ILIKE $2 OR c.customer_no ILIKE $2)
          AND ($3::uuid IS NULL OR c.primary_branch_id = $3)
          AND ($4::uuid IS NULL OR c.customer_id = $4)
        ORDER BY c.created_at DESC LIMIT $5`,
      [session.tenantId, parsed.data.q ? `%${parsed.data.q}%` : null, branchId, customerId, parsed.data.limit],
    );
    return result.rows;
  });
  return NextResponse.json({ items: rows });
}
