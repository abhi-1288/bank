import { NextRequest, NextResponse } from "next/server";
import { authorizeApi } from "@/lib/auth/access";
import { withTenant } from "@/lib/db/pool";
import { serviceErrorResponse } from "@/lib/http/service-error";

export async function GET(request: NextRequest) {
  const auth = await authorizeApi(request, ["tenant.customer.read", "portal.customer.access"]);
  if (auth.error) return auth.error;
  const tenantId = auth.session.tenantId;
  if (!tenantId) return serviceErrorResponse(new Error("TENANT_REQUIRED"), "Deposits unavailable");
  try {
    const res = await withTenant(tenantId, async (client) => {
      let customerId: string | null = null;
      let branchId: string | null = null;
      if (auth.session.portal === "CUSTOMER") {
        const own = await client.query<{ customer_id: string }>(
          `SELECT customer_id FROM banking.customers WHERE tenant_id = $1 AND user_id = $2 LIMIT 1`,
          [tenantId, auth.session.userId],
        );
        customerId = own.rows[0]?.customer_id ?? "00000000-0000-0000-0000-000000000000";
      } else if (auth.session.portal === "BRANCH") {
        const own = await client.query<{ branch_id: string }>(
          `SELECT branch_id FROM banking.employees WHERE tenant_id = $1 AND user_id = $2 LIMIT 1`,
          [tenantId, auth.session.userId],
        );
        branchId = own.rows[0]?.branch_id ?? "00000000-0000-0000-0000-000000000000";
      }
      const rows = await client.query<{
        id: string;
        certificate_no: string;
        type: string;
        principal_or_installment_paise: string;
        tenure_months: number;
        interest_rate_bps: number;
        maturity_amount_paise: string;
        status: string;
        created_at: Date;
        customer_name: string | null;
      }>(
        `SELECT d.id, d.certificate_no, d.type, d.principal_or_installment_paise,
                d.tenure_months, d.interest_rate_bps, d.maturity_amount_paise,
                d.status, d.created_at, c.full_name AS customer_name
           FROM public.deposits d
           LEFT JOIN banking.customers c ON c.tenant_id = d.tenant_id AND c.customer_id = d.customer_id
          WHERE d.tenant_id = $1
            AND ($2::uuid IS NULL OR d.customer_id = $2)
            AND ($3::uuid IS NULL OR c.primary_branch_id = $3)
          ORDER BY d.created_at DESC LIMIT 50`,
        [tenantId, customerId, branchId],
      );
      return rows.rows.map((r) => ({
        id: r.id,
        certificateNo: r.certificate_no,
        type: r.type,
        principalOrInstallmentPaise: Number(r.principal_or_installment_paise),
        tenureMonths: r.tenure_months,
        interestRateBps: r.interest_rate_bps,
        maturityAmountPaise: Number(r.maturity_amount_paise),
        status: r.status,
        createdAt: r.created_at instanceof Date ? r.created_at.toISOString() : String(r.created_at),
        customerName: r.customer_name,
      }));
    });
    return NextResponse.json({ deposits: res });
  } catch (error) {
    return serviceErrorResponse(error, "Unable to load deposits");
  }
}
