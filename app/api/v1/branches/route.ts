import { NextRequest, NextResponse } from "next/server";
import { authorizeApi } from "@/lib/auth/access";
import { withTenant } from "@/lib/db/pool";
import { badRequest, validationErrors } from "@/lib/http/problem";
import { queryListSchema } from "@/lib/validation";

export async function GET(request: NextRequest) {
  const auth = await authorizeApi(request, "tenant.branch.read");
  if (auth.error) return auth.error;
  const parsed = queryListSchema.safeParse(Object.fromEntries(request.nextUrl.searchParams));
  if (!parsed.success) return badRequest("Invalid query.", validationErrors(parsed.error.issues));

  const rows = await withTenant(auth.session.tenantId!, async (client) => {
    const result = await client.query(
      `SELECT branch_id, branch_code, name, city, status
         FROM banking.branches
        WHERE tenant_id = $1
          AND ($2::text IS NULL OR name ILIKE $2 OR branch_code ILIKE $2 OR city ILIKE $2)
        ORDER BY name ASC LIMIT $3`,
      [auth.session.tenantId, parsed.data.q ? `%${parsed.data.q}%` : null, parsed.data.limit],
    );
    return result.rows;
  });
  return NextResponse.json({ items: rows });
}
