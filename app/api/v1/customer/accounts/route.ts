import { NextRequest, NextResponse } from "next/server";
import { authorizeApi } from "@/lib/auth/access";
import { BranchScopeError, openAccountForCustomer, WorkflowError } from "@/lib/banking/customer-accounts";
import { isCustomerOperativeAccountProduct } from "@/lib/banking/customer-products";
import { withTenant } from "@/lib/db/pool";
import { badRequest, notFound, problem, validationErrors } from "@/lib/http/problem";
import { serviceErrorResponse } from "@/lib/http/service-error";
import { accountOpenRequestSchema } from "@/lib/validation";

export async function GET(request: NextRequest) {
  const auth = await authorizeApi(request, "portal.customer.access");
  if (auth.error) return auth.error;
  if (auth.session.portal !== "CUSTOMER" || !auth.session.tenantId || !auth.session.userId) {
    return badRequest("A customer portal session is required.");
  }

  try {
    const data = await withTenant(auth.session.tenantId, async (client) => {
      const customerResult = await client.query<{
        customer_id: string;
        customer_no: string;
        full_name: string;
        status: string;
        kyc_status: string | null;
      }>(
        `SELECT customer_id, customer_no, full_name, status, kyc_status
           FROM banking.customers
          WHERE tenant_id = $1 AND user_id = $2
          LIMIT 1`,
        [auth.session.tenantId, auth.session.userId],
      );
      const customer = customerResult.rows[0];
      if (!customer) return { customer: null, products: [] };

      const productsResult = await client.query<{
        id: string;
        code: string;
        product_type_code: string;
        name: string;
        category: string;
        min_balance_paise: string;
        interest_rate_bps: number;
      }>(
        `SELECT id, code, product_type_code, name, category, min_balance_paise, interest_rate_bps
           FROM public.banking_products
          WHERE tenant_id = $1 AND status = 'ACTIVE'
            AND category = 'DEPOSIT' AND product_type_code IN ('01', '02')
          ORDER BY name`,
        [auth.session.tenantId],
      );
      return {
        customer: {
          customerNo: customer.customer_no,
          fullName: customer.full_name,
          kycApproved: customer.status === "ACTIVE" || customer.kyc_status === "VERIFIED",
          kycStatus: customer.kyc_status,
        },
        products: productsResult.rows
          .filter((product) =>
            isCustomerOperativeAccountProduct({
              category: product.category,
              productTypeCode: product.product_type_code,
            }),
          )
          .map((product) => ({
            id: product.id,
            code: product.code,
            name: product.name,
            minBalancePaise: Number(product.min_balance_paise),
            interestRateBps: product.interest_rate_bps,
          })),
      };
    });
    return NextResponse.json(data);
  } catch (error) {
    return serviceErrorResponse(error, "Unable to load account opening options");
  }
}

export async function POST(request: NextRequest) {
  const auth = await authorizeApi(request, "portal.customer.access");
  if (auth.error) return auth.error;
  if (auth.session.portal !== "CUSTOMER" || !auth.session.tenantId || !auth.session.userId) {
    return badRequest("A customer portal session is required.");
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return badRequest("Request body must be valid JSON.");
  }
  const parsed = accountOpenRequestSchema.safeParse(body);
  if (!parsed.success) {
    return badRequest("Account opening details are invalid.", validationErrors(parsed.error.issues));
  }
  if (!parsed.data.productId) return badRequest("Select an account product.");

  try {
    const customerResult = await withTenant(auth.session.tenantId, (client) =>
      client.query<{ customer_id: string }>(
        `SELECT customer_id
           FROM banking.customers
          WHERE tenant_id = $1 AND user_id = $2
          LIMIT 1`,
        [auth.session.tenantId, auth.session.userId],
      ),
    );
    const customerId = customerResult.rows[0]?.customer_id;
    if (!customerId) return notFound("Customer profile not found.");

    const result = await openAccountForCustomer(auth.session, {
      customerId,
      productId: parsed.data.productId,
      openingDepositRupees: parsed.data.openingDepositRupees,
      notes: parsed.data.notes || undefined,
      submitForApproval: true,
    });
    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    if (error instanceof WorkflowError || error instanceof BranchScopeError) {
      return problem(error.status, error.code, "Account opening request failed", error.message);
    }
    return serviceErrorResponse(error, "Unable to submit account opening request");
  }
}
