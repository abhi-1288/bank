import { NextRequest, NextResponse } from "next/server";
import { authorizeApi } from "@/lib/auth/access";
import { withTenant } from "@/lib/db/pool";
import { badRequest, problem, validationErrors } from "@/lib/http/problem";
import { serviceErrorResponse } from "@/lib/http/service-error";
import { createCustomerIdentity, IdentityCreateError } from "@/lib/identity/create";
import { customerCreateSchema, queryListSchema } from "@/lib/validation";

export async function POST(request: NextRequest) {
  const auth = await authorizeApi(request, "tenant.customer.create");
  if (auth.error) return auth.error;

  const parsed = customerCreateSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return badRequest("Customer payload is invalid.", validationErrors(parsed.error.issues));

  try {
    const result = await createCustomerIdentity(auth.session, parsed.data);
    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    if (error instanceof IdentityCreateError) {
      return problem(error.status, error.code, "Customer creation failed", error.message);
    }
    return serviceErrorResponse(error, "Customer creation failed");
  }
}

export async function GET(request: NextRequest) {
  const auth = await authorizeApi(request, "tenant.customer.read");
  if (auth.error) return auth.error;

  const parsed = queryListSchema.safeParse(Object.fromEntries(request.nextUrl.searchParams));
  if (!parsed.success) return badRequest("Invalid query.", validationErrors(parsed.error.issues));

  const { session: s } = auth;
  if (!s.tenantId) return serviceErrorResponse(new Error("TENANT_REQUIRED"), "Unable to load customers");

  try {
    const rows = await withTenant(s.tenantId, async (client) => {
      let branchId: string | null = null;
      if (s.portal === "BRANCH") {
        const own = await client.query<{ branch_id: string }>(
          `SELECT branch_id FROM banking.employees
           WHERE tenant_id = $1 AND user_id = $2 LIMIT 1`,
          [s.tenantId, s.userId],
        );
        branchId = own.rows[0]?.branch_id ?? "00000000-0000-0000-0000-000000000000";
      }

      const searchQ = parsed.data.q ? `%${parsed.data.q}%` : null;
      const searchIfsc = parsed.data.ifsc ? `%${parsed.data.ifsc}%` : null;
      const searchAccount = parsed.data.accountNo ? `%${parsed.data.accountNo}%` : null;

      const result = await client.query(
        `SELECT c.customer_id, c.customer_no, c.user_id, c.full_name, c.customer_type, c.status,
                c.created_at, u.display_name, COALESCE(u.email, c.email) AS email,
                COALESCE(NULLIF(u.mobile, ''), NULLIF(c.mobile, '')) AS mobile,
                u.user_type, u.status AS user_status,
                b.name AS branch, b.ifsc AS branch_ifsc, c.primary_branch_id,
                (SELECT count(*)::int FROM public.bank_accounts a
                  WHERE a.tenant_id = c.tenant_id AND a.customer_id = c.customer_id) AS account_count,
                COALESCE(
                  (SELECT sum(a.ledger_balance_paise)::bigint FROM public.bank_accounts a
                    WHERE a.tenant_id = c.tenant_id AND a.customer_id = c.customer_id),
                  0
                ) AS total_balance_paise,
                COALESCE(
                  (SELECT json_agg(
                     json_build_object(
                       'id', a.id,
                       'accountNumber', a.account_number,
                       'ifsc', a.ifsc,
                       'status', a.status,
                       'ledgerBalancePaise', a.ledger_balance_paise,
                       'productName', p.name
                     ) ORDER BY a.opened_at ASC
                   )
                   FROM public.bank_accounts a
                   LEFT JOIN public.banking_products p ON p.tenant_id = a.tenant_id AND p.id = a.product_id
                   WHERE a.tenant_id = c.tenant_id AND a.customer_id = c.customer_id),
                  '[]'::json
                ) AS accounts
         FROM banking.customers c
         LEFT JOIN banking.users u ON u.tenant_id = c.tenant_id AND u.user_id = c.user_id
         LEFT JOIN banking.branches b ON b.tenant_id = c.tenant_id AND b.branch_id = c.primary_branch_id
         WHERE c.tenant_id = $1
           AND ($2::uuid IS NULL OR c.primary_branch_id = $2)
           AND ($3::text IS NULL OR c.full_name ILIKE $3 OR c.customer_no ILIKE $3 OR u.email ILIKE $3 OR c.email ILIKE $3)
           AND ($4::text IS NULL OR b.ifsc ILIKE $4)
           AND ($5::text IS NULL OR c.customer_no ILIKE $5 OR EXISTS (
             SELECT 1 FROM public.bank_accounts a
              WHERE a.tenant_id = c.tenant_id AND a.customer_id = c.customer_id AND a.account_number ILIKE $5
           ))
         ORDER BY c.created_at DESC LIMIT $6`,
        [s.tenantId, branchId, searchQ, searchIfsc, searchAccount, parsed.data.limit],
      );
      return result.rows;
    });

    return NextResponse.json({ items: rows });
  } catch (error) {
    return serviceErrorResponse(error, "Unable to load customers");
  }
}