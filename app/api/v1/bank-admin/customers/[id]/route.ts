import { NextRequest, NextResponse } from "next/server";
import { authorizeApi } from "@/lib/auth/access";
import { withTenant } from "@/lib/db/pool";
import { badRequest, notFound } from "@/lib/http/problem";
import { serviceErrorResponse } from "@/lib/http/service-error";
import { uuidSchema } from "@/lib/validation";

type Context = { params: Promise<{ id: string }> };

export async function GET(request: NextRequest, context: Context) {
  const auth = await authorizeApi(request, "tenant.customer.read");
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const parsedId = uuidSchema.safeParse(id);
  if (!parsedId.success) return badRequest("Invalid customer id.");

  const tenantId = auth.session.tenantId;
  if (!tenantId) return serviceErrorResponse(new Error("TENANT_REQUIRED"), "Unable to load customer");

  try {
    const data = await withTenant(tenantId, async (client) => {
      const custRes = await client.query(
        `SELECT c.customer_id, c.customer_no, c.user_id, c.full_name, c.customer_type,
                c.status, c.primary_branch_id, c.created_at,
                COALESCE(u.email, c.email) AS email,
                COALESCE(NULLIF(u.mobile, ''), NULLIF(c.mobile, '')) AS mobile,
                u.user_type, u.status AS user_status,
                b.name AS branch_name, b.branch_code, b.ifsc AS branch_ifsc,
                EXISTS (
                  SELECT 1 FROM banking.credentials cr
                   WHERE cr.tenant_id = c.tenant_id AND cr.user_id = c.user_id
                ) AS has_credentials
           FROM banking.customers c
           LEFT JOIN banking.users u ON u.tenant_id = c.tenant_id AND u.user_id = c.user_id
           LEFT JOIN banking.branches b ON b.tenant_id = c.tenant_id AND b.branch_id = c.primary_branch_id
          WHERE c.tenant_id = $1 AND c.customer_id = $2`,
        [tenantId, parsedId.data],
      );
      const c = custRes.rows[0];
      if (!c) return null;

      const [accountsRes, depositsRes, loansRes, cardsRes, activityRes, productsRes] = await Promise.all([
        client.query(
          `SELECT a.id, a.account_number, a.ifsc, a.currency, a.ledger_balance_paise,
                  a.hold_balance_paise, a.status, a.opened_at,
                  p.id AS product_id, p.code AS product_code, p.name AS product_name, p.category AS product_category,
                  b.name AS branch_name, b.branch_code
             FROM public.bank_accounts a
             LEFT JOIN public.banking_products p ON p.tenant_id = a.tenant_id AND p.id = a.product_id
             LEFT JOIN banking.branches b ON b.tenant_id = a.tenant_id AND b.branch_id = a.home_branch_id
            WHERE a.tenant_id = $1 AND a.customer_id = $2
            ORDER BY a.opened_at ASC`,
          [tenantId, parsedId.data],
        ),
        client.query(
          `SELECT id, type, certificate_no, principal_or_installment_paise, tenure_months,
                  interest_rate_bps, maturity_date, maturity_amount_paise, status
             FROM public.deposits
            WHERE tenant_id = $1 AND customer_id = $2
            ORDER BY created_at DESC LIMIT 30`,
          [tenantId, parsedId.data],
        ),
        client.query(
          `SELECT id, loan_no, product_name, principal_paise, outstanding_paise,
                  interest_rate_bps, emi_paise, status, next_due_date
             FROM public.loans
            WHERE tenant_id = $1 AND customer_id = $2
            ORDER BY created_at DESC LIMIT 30`,
          [tenantId, parsedId.data],
        ),
        client.query(
          `SELECT id, type, masked_number, network, status, account_id
             FROM public.cards
            WHERE tenant_id = $1 AND customer_id = $2
            LIMIT 30`,
          [tenantId, parsedId.data],
        ),
        client.query(
          `SELECT event_id, action, entity_type, entity_id, payload_json, created_at
             FROM banking.audit_events
            WHERE tenant_id = $1
              AND ((entity_type = 'CUSTOMER' AND entity_id = $2)
                   OR (payload_json->>'customerId') = $3)
            ORDER BY created_at DESC LIMIT 40`,
          [tenantId, c.customer_no, parsedId.data],
        ),
        client.query(
          `SELECT id, code, product_type_code, name, category, interest_rate_bps, min_balance_paise
             FROM public.banking_products
            WHERE tenant_id = $1 AND status = 'ACTIVE' AND category = 'DEPOSIT'
            ORDER BY product_type_code ASC, name ASC`,
          [tenantId],
        ),
      ]);

      return {
        customer: {
          id: c.customer_id,
          customerNo: c.customer_no,
          userId: c.user_id,
          fullName: c.full_name,
          customerType: c.customer_type,
          status: c.status,
          email: c.email,
          mobile: c.mobile,
          userStatus: c.user_status,
          branchId: c.primary_branch_id,
          branchName: c.branch_name,
          branchCode: c.branch_code,
          branchIfsc: c.branch_ifsc,
          hasCredentials: Boolean(c.has_credentials),
          createdAt: c.created_at ? new Date(c.created_at).toISOString() : null,
        },
        accounts: accountsRes.rows.map((a) => ({
          id: a.id,
          accountNumber: a.account_number,
          ifsc: a.ifsc,
          currency: a.currency,
          ledgerBalancePaise: Number(a.ledger_balance_paise ?? 0),
          holdBalancePaise: Number(a.hold_balance_paise ?? 0),
          status: a.status,
          openedAt: a.opened_at ? new Date(a.opened_at).toISOString() : null,
          productId: a.product_id,
          productCode: a.product_code,
          productName: a.product_name,
          productCategory: a.product_category,
          branchName: a.branch_name,
          branchCode: a.branch_code,
        })),
        deposits: depositsRes.rows.map((d) => ({
          id: d.id,
          type: d.type,
          certificateNo: d.certificate_no,
          principalPaise: Number(d.principal_or_installment_paise ?? 0),
          tenureMonths: Number(d.tenure_months ?? 0),
          interestRateBps: Number(d.interest_rate_bps ?? 0),
          maturityDate: d.maturity_date ? String(d.maturity_date) : null,
          maturityAmountPaise: Number(d.maturity_amount_paise ?? 0),
          status: d.status,
        })),
        loans: loansRes.rows.map((l) => ({
          id: l.id,
          loanNo: l.loan_no,
          productName: l.product_name,
          principalPaise: Number(l.principal_paise ?? 0),
          outstandingPaise: Number(l.outstanding_paise ?? 0),
          interestRateBps: Number(l.interest_rate_bps ?? 0),
          emiPaise: Number(l.emi_paise ?? 0),
          status: l.status,
          nextDueDate: l.next_due_date ? String(l.next_due_date) : null,
        })),
        cards: cardsRes.rows.map((card) => ({
          id: card.id,
          type: card.type,
          maskedNumber: card.masked_number,
          network: card.network,
          status: card.status,
          accountId: card.account_id,
        })),
        activity: activityRes.rows.map((a) => ({
          id: a.event_id,
          action: a.action,
          entityType: a.entity_type,
          entityId: a.entity_id,
          createdAt: a.created_at ? new Date(a.created_at).toISOString() : null,
        })),
        products: productsRes.rows.map((p) => ({
          id: p.id,
          code: p.code,
          productTypeCode: p.product_type_code,
          name: p.name,
          category: p.category,
          interestRateBps: Number(p.interest_rate_bps ?? 0),
          minBalancePaise: Number(p.min_balance_paise ?? 0),
        })),
      };
    });

    if (!data) return notFound("Customer not found for this bank.");
    return NextResponse.json(data);
  } catch (error) {
    return serviceErrorResponse(error, "Unable to load customer details");
  }
}
