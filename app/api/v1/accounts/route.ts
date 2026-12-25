import { NextRequest, NextResponse } from "next/server";
import { authorizeApi } from "@/lib/auth/access";
import { BranchScopeError, requireBranchScope } from "@/lib/banking/branch-scope";
import { withTenant } from "@/lib/db/pool";
import { problem } from "@/lib/http/problem";
import { serviceErrorResponse } from "@/lib/http/service-error";

export async function GET(request: NextRequest) {
  const auth = await authorizeApi(request, ["tenant.account.create", "tenant.account.approve", "tenant.customer.read"]);
  if (auth.error) return auth.error;
  const tenantId = auth.session.tenantId;
  if (!tenantId) return serviceErrorResponse(new Error("TENANT_REQUIRED"), "Accounts unavailable");
  try {
    const res = await withTenant(tenantId, async (client) => {
      const scopeBranchId = await requireBranchScope(client, auth.session);
      const rows = await client.query(
        `SELECT a.id, a.account_number, a.status, a.ledger_balance_paise, a.opened_at, a.ifsc,
                p.name AS product_name, c.full_name AS customer_name, c.customer_no, c.customer_id
           FROM public.bank_accounts a
           LEFT JOIN public.banking_products p ON p.tenant_id = a.tenant_id AND p.id = a.product_id
           LEFT JOIN banking.customers c ON c.tenant_id = a.tenant_id AND c.customer_id = a.customer_id
          WHERE a.tenant_id = $1
            AND ($2::uuid IS NULL OR a.home_branch_id = $2)
          ORDER BY a.opened_at DESC LIMIT 100`,
        [tenantId, scopeBranchId],
      );
      return rows.rows.map((r) => ({
        id: r.id,
        accountNumber: r.account_number,
        ifsc: r.ifsc,
        status: r.status,
        ledgerBalancePaise: Number(r.ledger_balance_paise ?? 0),
        openedAt: r.opened_at instanceof Date ? r.opened_at.toISOString() : String(r.opened_at),
        productName: r.product_name,
        customerName: r.customer_name,
        customerNo: r.customer_no,
        customerId: r.customer_id,
      }));
    });
    return NextResponse.json({ accounts: res });
  } catch (error) {
    if (error instanceof BranchScopeError) {
      return problem(error.status, error.code, "Access denied", error.message);
    }
    return serviceErrorResponse(error, "Unable to load accounts");
  }
}
