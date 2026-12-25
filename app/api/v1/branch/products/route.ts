import { NextRequest, NextResponse } from "next/server";
import { authorizeApi } from "@/lib/auth/access";
import { resolveEmployeeBranch } from "@/lib/banking/branch-scope";
import { withTenant } from "@/lib/db/pool";
import { serviceErrorResponse } from "@/lib/http/service-error";

/** Returns the authenticated employee's assigned branch and active banking products. */
export async function GET(request: NextRequest) {
  const auth = await authorizeApi(request, ["portal.branch.access", "portal.bank_admin.access", "portal.head_office.access"]);
  if (auth.error) return auth.error;

  const tenantId = auth.session.tenantId;
  if (!tenantId) return serviceErrorResponse(new Error("TENANT_REQUIRED"), "Products unavailable");

  try {
    const data = await withTenant(tenantId, async (client) => {
      const [assignedBranch, productsRes, branchesRes] = await Promise.all([
        resolveEmployeeBranch(client, auth.session),
        client.query<{
          id: string;
          code: string;
          product_type_code: string;
          name: string;
          category: string;
          interest_rate_bps: number;
          min_balance_paise: string;
          max_balance_paise: string;
          fee_paise: string;
          daily_tx_limit_paise: string;
          approval_required: boolean;
        }>(
          `SELECT id, code, product_type_code, name, category, interest_rate_bps,
                  min_balance_paise, max_balance_paise, fee_paise, daily_tx_limit_paise, approval_required
             FROM public.banking_products
            WHERE tenant_id = $1 AND status = 'ACTIVE'
            ORDER BY CASE WHEN category = 'DEPOSIT' THEN 0 ELSE 1 END, product_type_code ASC, name ASC`,
          [tenantId],
        ),
        auth.session.portal === "BRANCH"
          ? Promise.resolve({ rows: [] as Array<{ branch_id: string; branch_code: string; name: string; ifsc: string }> })
          : client.query<{ branch_id: string; branch_code: string; name: string; ifsc: string }>(
              `SELECT branch_id, branch_code, name, ifsc
                 FROM banking.branches
                WHERE tenant_id = $1 AND status = 'ACTIVE'
                ORDER BY name ASC`,
              [tenantId],
            ),
      ]);

      return {
        assignedBranch,
        branches: assignedBranch && auth.session.portal === "BRANCH"
          ? [{
              id: assignedBranch.branchId,
              branchCode: assignedBranch.branchCode,
              name: assignedBranch.name,
              ifsc: assignedBranch.ifsc,
            }]
          : branchesRes.rows.map((b) => ({
              id: b.branch_id,
              branchCode: b.branch_code,
              name: b.name,
              ifsc: b.ifsc,
            })),
        products: productsRes.rows.map((p) => ({
          id: p.id,
          code: p.code,
          productTypeCode: p.product_type_code,
          name: p.name,
          category: p.category,
          interestRateBps: Number(p.interest_rate_bps ?? 0),
          minBalancePaise: Number(p.min_balance_paise ?? 0),
          maxBalancePaise: Number(p.max_balance_paise ?? 0),
          feePaise: Number(p.fee_paise ?? 0),
          dailyTxLimitPaise: Number(p.daily_tx_limit_paise ?? 0),
          approvalRequired: Boolean(p.approval_required),
        })),
      };
    });

    return NextResponse.json(data);
  } catch (error) {
    return serviceErrorResponse(error, "Unable to load banking products");
  }
}
