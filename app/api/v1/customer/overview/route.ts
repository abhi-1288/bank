import { NextRequest, NextResponse } from "next/server";
import { authorizeApi } from "@/lib/auth/access";
import { badRequest } from "@/lib/http/problem";
import { withTenant } from "@/lib/db/pool";
import { serviceErrorResponse } from "@/lib/http/service-error";
import { uuidSchema } from "@/lib/validation";

export async function GET(request: NextRequest) {
  const auth = await authorizeApi(request, "portal.customer.access");
  if (auth.error) return auth.error;
  const tenantId = auth.session.tenantId;
  if (!tenantId) return serviceErrorResponse(new Error("TENANT_REQUIRED"), "Customer portal unavailable");
  const requestedAccountId = request.nextUrl.searchParams.get("accountId");
  if (requestedAccountId && !uuidSchema.safeParse(requestedAccountId).success) {
    return badRequest("Invalid account id.");
  }
  const accountId = requestedAccountId || null;

  try {
    const data = await withTenant(tenantId, async (client) => {
      const custRes = await client.query<{
        customer_id: string;
        customer_no: string;
        full_name: string;
        status: string;
        email: string | null;
        mobile: string | null;
        branch_name: string | null;
        branch_ifsc: string | null;
      }>(
        `SELECT c.customer_id, c.customer_no, c.full_name, c.status, c.email, c.mobile,
                b.name AS branch_name, b.ifsc AS branch_ifsc
           FROM banking.customers c
           LEFT JOIN banking.branches b ON b.tenant_id = c.tenant_id AND b.branch_id = c.primary_branch_id
          WHERE c.tenant_id = $1 AND c.user_id = $2
          LIMIT 1`,
        [tenantId, auth.session.userId],
      );
      const customer = custRes.rows[0] ?? null;
      if (!customer) {
        return {
          customer: null,
          accounts: [],
          deposits: [],
          loans: [],
          cards: [],
          recentTransactions: [],
          summary: {
            totalBalancePaise: 0,
            totalDepositsPaise: 0,
            totalLoanOutstandingPaise: 0,
            activeCards: 0,
          },
        };
      }

      const [accounts, deposits, loans, cards, txns] = await Promise.all([
        client.query<{
          id: string;
          account_number: string;
          ifsc: string;
          currency: string;
          ledger_balance_paise: string;
          hold_balance_paise: string;
          lien_balance_paise: string;
          status: string;
          product_name: string | null;
        }>(
          `SELECT a.id, a.account_number, a.ifsc, a.currency, a.ledger_balance_paise,
                  a.hold_balance_paise, a.lien_balance_paise, a.status, p.name AS product_name
             FROM public.bank_accounts a
             LEFT JOIN public.banking_products p ON p.tenant_id = a.tenant_id AND p.id = a.product_id
            WHERE a.tenant_id = $1 AND a.customer_id = $2
            ORDER BY a.opened_at DESC`,
          [tenantId, customer.customer_id],
        ),
        client.query<{
          id: string;
          type: string;
          certificate_no: string;
          principal_or_installment_paise: string;
          maturity_amount_paise: string;
          maturity_date: Date | string;
          status: string;
        }>(
          `SELECT id, type, certificate_no, principal_or_installment_paise, maturity_amount_paise, maturity_date, status
             FROM public.deposits WHERE tenant_id = $1 AND customer_id = $2 ORDER BY created_at DESC LIMIT 10`,
          [tenantId, customer.customer_id],
        ),
        client.query<{
          id: string;
          loan_no: string;
          product_name: string;
          outstanding_paise: string;
          emi_paise: string;
          status: string;
        }>(
          `SELECT id, loan_no, product_name, outstanding_paise, emi_paise, status
             FROM public.loans WHERE tenant_id = $1 AND customer_id = $2 ORDER BY created_at DESC LIMIT 10`,
          [tenantId, customer.customer_id],
        ),
        client.query<{
          id: string;
          type: string;
          masked_number: string;
          network: string;
          status: string;
        }>(
          `SELECT id, type, masked_number, network, status
             FROM public.cards WHERE tenant_id = $1 AND customer_id = $2`,
          [tenantId, customer.customer_id],
        ),
        client.query<{
          journal_id: string;
          reference: string;
          channel: string;
          narration: string;
          posted_at: Date;
          account_number: string;
          debit_paise: string;
          credit_paise: string;
        }>(
          `SELECT l.journal_id, j.reference, j.channel, j.narration, j.posted_at,
                  l.account_number, l.debit_paise, l.credit_paise
             FROM public.journal_lines l
             JOIN public.journal_entries j ON j.tenant_id = l.tenant_id AND j.id = l.journal_id
             JOIN public.bank_accounts a ON a.tenant_id = l.tenant_id AND a.account_number = l.account_number
            WHERE l.tenant_id = $1 AND a.customer_id = $2
              AND ($3::uuid IS NULL OR a.id = $3)
            ORDER BY j.posted_at DESC LIMIT 10`,
          [tenantId, customer.customer_id, accountId],
        ),
      ]);

      const totalBalancePaise = accounts.rows.reduce((s, a) => s + Number(a.ledger_balance_paise), 0);
      const totalDepositsPaise = deposits.rows
        .filter((d) => d.status === "ACTIVE")
        .reduce((s, d) => s + Number(d.principal_or_installment_paise), 0);
      const totalLoanOutstandingPaise = loans.rows
        .filter((l) => l.status === "ACTIVE" || l.status === "DISBURSED")
        .reduce((s, l) => s + Number(l.outstanding_paise), 0);

      return {
        customer: {
          id: customer.customer_id,
          customerNo: customer.customer_no,
          fullName: customer.full_name,
          status: customer.status,
          email: customer.email,
          mobile: customer.mobile,
          branchName: customer.branch_name,
          branchIfsc: customer.branch_ifsc,
        },
        summary: {
          totalBalancePaise,
          totalDepositsPaise,
          totalLoanOutstandingPaise,
          activeCards: cards.rows.filter((c) => c.status === "ACTIVE").length,
        },
        accounts: accounts.rows.map((a) => ({
          id: a.id,
          accountNumber: a.account_number,
          ifsc: a.ifsc,
          currency: a.currency,
          productName: a.product_name ?? "Account",
          ledgerBalancePaise: Number(a.ledger_balance_paise),
          availableBalancePaise:
            Number(a.ledger_balance_paise) - Number(a.hold_balance_paise) - Number(a.lien_balance_paise),
          status: a.status,
        })),
        deposits: deposits.rows.map((d) => ({
          id: d.id,
          type: d.type,
          certificateNo: d.certificate_no,
          amountPaise: Number(d.principal_or_installment_paise),
          maturityAmountPaise: Number(d.maturity_amount_paise),
          maturityDate: String(d.maturity_date),
          status: d.status,
        })),
        loans: loans.rows.map((l) => ({
          id: l.id,
          loanNo: l.loan_no,
          productName: l.product_name,
          outstandingPaise: Number(l.outstanding_paise),
          emiPaise: Number(l.emi_paise),
          status: l.status,
        })),
        cards: cards.rows.map((c) => ({
          id: c.id,
          type: c.type,
          maskedNumber: c.masked_number,
          network: c.network,
          status: c.status,
        })),
        recentTransactions: txns.rows.map((t) => ({
          id: t.journal_id,
          reference: t.reference,
          channel: t.channel,
          narration: t.narration,
          accountNumber: t.account_number,
          debitPaise: Number(t.debit_paise),
          creditPaise: Number(t.credit_paise),
          postedAt: t.posted_at instanceof Date ? t.posted_at.toISOString() : String(t.posted_at),
        })),
      };
    });

    return NextResponse.json(data);
  } catch (error) {
    return serviceErrorResponse(error, "Unable to load customer overview");
  }
}
