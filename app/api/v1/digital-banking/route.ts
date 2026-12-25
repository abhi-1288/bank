import { NextRequest, NextResponse } from "next/server";
import { authorizeApi } from "@/lib/auth/access";
import { withTenant } from "@/lib/db/pool";
import { serviceErrorResponse } from "@/lib/http/service-error";

interface DigitalBankingDashboard {
  totalAccounts: number;
  activeAccounts: number;
  frozenAccounts: number;
  totalBalancePaise: number;
  recentAccounts: RecentAccount[];
}

interface RecentAccount {
  accountNumber: string;
  status: string;
  balancePaise: number;
  customerName: string;
  openedAt: string;
}

export async function GET(request: NextRequest) {
  const auth = await authorizeApi(request, "tenant.digital-banking.read");
  if (auth.error) return auth.error;
  const tenantId = auth.session.tenantId;
  if (!tenantId) return serviceErrorResponse(new Error("TENANT_REQUIRED"), "Digital banking unavailable");
  try {
    const res = await withTenant(tenantId, async (client) => {
      // Summary stats for digital banking dashboard
      const [balances, recent] = await Promise.all([
        client.query(
          `SELECT 
             count(*) AS total_accounts,
             count(*) FILTER (WHERE status = 'ACTIVE') AS active_accounts,
             count(*) FILTER (WHERE status = 'FROZEN') AS frozen_accounts,
             sum(ledger_balance_paise) AS total_balance_paise
            FROM public.bank_accounts WHERE tenant_id = $1`,
          [tenantId],
        ),
        client.query(
          `SELECT a.account_number, a.status, a.ledger_balance_paise, a.opened_at,
                  c.full_name AS customer_name
           FROM public.bank_accounts a
           LEFT JOIN banking.customers c ON c.tenant_id = a.tenant_id AND c.customer_id = a.customer_id
          WHERE a.tenant_id = $1
          ORDER BY a.opened_at DESC LIMIT 10`,
          [tenantId],
        ),
      ]);
      return {
        totalAccounts: balances.rows[0].total_accounts,
        activeAccounts: balances.rows[0].active_accounts,
        frozenAccounts: balances.rows[0].frozen_accounts,
        totalBalancePaise: Number(balances.rows[0].total_balance_paise || 0),
        recentAccounts: recent.rows.map((r: { account_number: string; status: string; ledger_balance_paise: number; opened_at: Date; full_name: string }) => ({
          accountNumber: r.account_number,
          status: r.status,
          balancePaise: r.ledger_balance_paise,
          customerName: r.full_name,
          openedAt: r.opened_at.toISOString(),
        })),
      };
    });
    return NextResponse.json({ dashboard: res });
  } catch (error) {
    return serviceErrorResponse(error, "Unable to load digital banking dashboard");
  }
}