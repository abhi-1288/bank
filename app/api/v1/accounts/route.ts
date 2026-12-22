import { NextRequest, NextResponse } from "next/server";
import { authorizeApi } from "@/lib/auth/access";
import { withTenant } from "@/lib/db/pool";
import { serviceErrorResponse } from "@/lib/http/service-error";

export async function GET(request: NextRequest) {
  const auth = await authorizeApi(request, "tenant.account.create");
  if (auth.error) return auth.error;
  const tenantId = auth.session.tenantId;
  if (!tenantId) return serviceErrorResponse(new Error("TENANT_REQUIRED"), "Accounts unavailable");
  try {
    const res = await withTenant(tenantId, async (client) => {
      const rows = await client.query(
        `SELECT a.id, a.account_number, a.status, a.ledger_balance_paise, a.opened_at,
                p.name AS product_name, c.full_name AS customer_name
           FROM public.bank_accounts a
           LEFT JOIN public.banking_products p ON p.tenant_id = a.tenant_id AND p.id = a.product_id
           LEFT JOIN banking.customers c ON c.tenant_id = a.tenant_id AND c.customer_id = a.customer_id
          WHERE a.tenant_id = $1
          ORDER BY a.opened_at DESC LIMIT 50`,
        [tenantId],
      );
      return rows.rows.map((r) => ({
        id: r.id,
        accountNumber: r.account_number,
        status: r.status,
        ledgerBalancePaise: r.ledger_balance_paise,
        openedAt: r.opened_at.toISOString(),
        productName: r.product_name,
        customerName: r.customer_name,
      }));
    });
    return NextResponse.json({ accounts: res });
  } catch (error) {
    return serviceErrorResponse(error, "Unable to load accounts");
  }
}
