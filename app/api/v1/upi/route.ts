import { NextRequest, NextResponse } from "next/server";
import { authorizeApi } from "@/lib/auth/access";
import { withTenant } from "@/lib/db/pool";
import { serviceErrorResponse } from "@/lib/http/service-error";

export async function GET(request: NextRequest) {
  const auth = await authorizeApi(request, ["tenant.customer.read", "portal.customer.access"]);
  if (auth.error) return auth.error;
  const tenantId = auth.session.tenantId;
  if (!tenantId) return serviceErrorResponse(new Error("TENANT_REQUIRED"), "UPI unavailable");
  try {
    const res = await withTenant(tenantId, async (client) => {
      let customerId: string | null = null;
      if (auth.session.portal === "CUSTOMER") {
        const own = await client.query<{ customer_id: string }>(
          `SELECT customer_id FROM banking.customers WHERE tenant_id = $1 AND user_id = $2 LIMIT 1`,
          [tenantId, auth.session.userId],
        );
        customerId = own.rows[0]?.customer_id ?? "00000000-0000-0000-0000-000000000000";
      }
      const rows = await client.query<{
        id: string;
        upi_id: string;
        linked_account_id: string;
        enabled: boolean;
        daily_limit_paise: string;
      }>(
        `SELECT u.id, u.upi_id, u.linked_account_id, u.enabled, u.daily_limit_paise
           FROM public.upi_profiles u
          WHERE u.tenant_id = $1
            AND ($2::uuid IS NULL OR u.customer_id = $2)
          ORDER BY u.upi_id ASC LIMIT 20`,
        [tenantId, customerId],
      );
      return rows.rows.map((r) => ({
        id: r.id,
        upiId: r.upi_id,
        linkedAccountId: r.linked_account_id,
        enabled: r.enabled,
        dailyLimitPaise: Number(r.daily_limit_paise),
      }));
    });
    return NextResponse.json({ upi: res });
  } catch (error) {
    return serviceErrorResponse(error, "Unable to load UPI profiles");
  }
}
