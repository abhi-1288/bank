import { NextRequest, NextResponse } from "next/server";
import { authorizeApi } from "@/lib/auth/access";
import { withTenant } from "@/lib/db/pool";
import { serviceErrorResponse } from "@/lib/http/service-error";

export async function GET(request: NextRequest) {
  const auth = await authorizeApi(request, "portal.customer.access");
  if (auth.error) return auth.error;
  const tenantId = auth.session.tenantId;
  if (!tenantId) return serviceErrorResponse(new Error("TENANT_REQUIRED"), "Statements unavailable");

  const accountNumber = request.nextUrl.searchParams.get("accountNumber") || null;

  try {
    const payload = await withTenant(tenantId, async (client) => {
      const custRes = await client.query<{ customer_id: string }>(
        `SELECT customer_id FROM banking.customers WHERE tenant_id = $1 AND user_id = $2 LIMIT 1`,
        [tenantId, auth.session.userId],
      );
      const customerId = custRes.rows[0]?.customer_id ?? null;
      if (!customerId) return { accounts: [], entries: [] };

      const [accountsRes, entriesRes] = await Promise.all([
        client.query<{ account_number: string; ifsc: string; ledger_balance_paise: string }>(
          `SELECT account_number, ifsc, ledger_balance_paise
             FROM public.bank_accounts WHERE tenant_id = $1 AND customer_id = $2 ORDER BY opened_at DESC`,
          [tenantId, customerId],
        ),
        client.query<{
          id: string;
          reference: string;
          channel: string;
          narration: string;
          posted_at: Date;
          account_number: string;
          debit_paise: string;
          credit_paise: string;
          status: string;
        }>(
          `SELECT j.id, j.reference, j.channel, j.narration, j.posted_at, j.status,
                  l.account_number, l.debit_paise, l.credit_paise
             FROM public.journal_lines l
             JOIN public.journal_entries j ON j.tenant_id = l.tenant_id AND j.id = l.journal_id
             JOIN public.bank_accounts a ON a.tenant_id = l.tenant_id AND a.account_number = l.account_number
            WHERE l.tenant_id = $1
              AND a.customer_id = $2
              AND ($3::text IS NULL OR l.account_number = $3)
            ORDER BY j.posted_at DESC LIMIT 100`,
          [tenantId, customerId, accountNumber],
        ),
      ]);

      return {
        accounts: accountsRes.rows.map((a) => ({
          accountNumber: a.account_number,
          ifsc: a.ifsc,
          balancePaise: Number(a.ledger_balance_paise),
        })),
        entries: entriesRes.rows.map((e) => ({
          id: e.id,
          reference: e.reference,
          channel: e.channel,
          narration: e.narration,
          status: e.status,
          accountNumber: e.account_number,
          debitPaise: Number(e.debit_paise),
          creditPaise: Number(e.credit_paise),
          postedAt: e.posted_at instanceof Date ? e.posted_at.toISOString() : String(e.posted_at),
        })),
      };
    });
    return NextResponse.json(payload);
  } catch (error) {
    return serviceErrorResponse(error, "Unable to load statements");
  }
}
