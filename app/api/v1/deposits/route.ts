import { NextRequest, NextResponse } from "next/server";
import { authorizeApi } from "@/lib/auth/access";
import { withTenant } from "@/lib/db/pool";
import { serviceErrorResponse } from "@/lib/http/service-error";

export async function GET(request: NextRequest) {
  const auth = await authorizeApi(request, "tenant.deposit.read");
  if (auth.error) return auth.error;
  const tenantId = auth.session.tenantId;
  if (!tenantId) return serviceErrorResponse(new Error("TENANT_REQUIRED"), "Deposits unavailable");
  try {
    const res = await withTenant(tenantId, async (client) => {
      const rows = await client.query(
        `SELECT d.id, d.product_name, d.type, d.principal_or_installment_paise, d.status, d.opened_at,
                 c.full_name AS customer_name
           FROM public.deposits d
           LEFT JOIN banking.customers c ON c.tenant_id = d.tenant_id AND c.customer_id = d.customer_id
          WHERE d.tenant_id = $1
          ORDER BY d.opened_at DESC LIMIT 50`,
        [tenantId],
      );
      return rows.rows.map((r) => ({
        id: r.id,
        productName: r.product_name,
        type: r.type,
        principalOrInstallmentPaise: r.principal_or_installment_paise,
        status: r.status,
        openedAt: r.opened_at.toISOString(),
        customerName: r.customer_name,
      }));
    });
    return NextResponse.json({ deposits: res });
  } catch (error) {
    return serviceErrorResponse(error, "Unable to load deposits");
  }
}
