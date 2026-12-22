import { NextRequest, NextResponse } from "next/server";
import { queryOne, withTenant } from "@/lib/db/pool";
import { isDbUnavailableError } from "@/lib/db/pool";

interface TenantRow {
  tenant_id: string;
  tenant_code: string;
  display_name: string;
}

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ code: string }> },
) {
  const { code: rawCode } = await context.params;
  const code = rawCode.trim().toUpperCase();
  if (!code) {
    return NextResponse.json({ found: false, bankCode: code, displayName: null, branches: [] }, { status: 404 });
  }

  try {
    const tenant = await queryOne<TenantRow>(
      `SELECT tenant_id, tenant_code, display_name
         FROM platform.tenants
        WHERE upper(tenant_code) = $1 AND status = 'ACTIVE'`,
      [code],
    );
    if (!tenant) {
      return NextResponse.json({ found: false, bankCode: code, displayName: null, branches: [] }, { status: 404 });
    }

    const branches = await withTenant(tenant.tenant_id, async (client) => {
      const result = await client.query<{
        branch_id: string;
        name: string;
        branch_code: string;
        city: string;
      }>(
        `SELECT branch_id, name, branch_code, city
           FROM banking.branches
          WHERE tenant_id = $1 AND status = 'ACTIVE'
          ORDER BY branch_code`,
        [tenant.tenant_id],
      );
      return result.rows.map((branch) => ({
        id: branch.branch_id,
        name: branch.name,
        branchCode: branch.branch_code,
        city: branch.city,
      }));
    });

    return NextResponse.json({
      found: true,
      bankCode: tenant.tenant_code,
      displayName: tenant.display_name,
      branches,
    });
  } catch (error) {
    if (!isDbUnavailableError(error)) throw error;
    return NextResponse.json(
      { error: { code: "DATABASE_UNAVAILABLE", message: "Bank lookup requires a reachable PostgreSQL database." } },
      { status: 503 },
    );
  }
}
