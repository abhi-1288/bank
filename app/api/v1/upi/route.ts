import { NextRequest, NextResponse } from "next/server";
import { authorizeApi } from "@/lib/auth/access";
import { withTenant } from "@/lib/db/pool";
import { serviceErrorResponse } from "@/lib/http/service-error";

export async function GET(request: NextRequest) {
  const auth = await authorizeApi(request, "tenant.upi.read");
  if (auth.error) return auth.error;
  const tenantId = auth.session.tenantId;
  if (!tenantId) return serviceErrorResponse(new Error("TENANT_REQUIRED"), "UPI unavailable");
  try {
    const res = await withTenant(tenantId, async (client) => {
      const rows = await client.query(
        `SELECT upi_id, upi_name, upi_status, mandates_active, created_at
           FROM public.upi_profiles
          WHERE tenant_id = $1
          ORDER BY created_at DESC LIMIT 20`,
        [tenantId],
      );
      return rows.rows.map((r) => ({
        upiId: r.upi_id,
        upiName: r.upi_name,
        upiStatus: r.upi_status,
        mandatesActive: r.mandates_active,
        createdAt: r.created_at.toISOString(),
      }));
    });
    return NextResponse.json({ upi: res });
  } catch (error) {
    return serviceErrorResponse(error, "Unable to load UPI profiles");
  }
}
