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
  const auth = await authorizeApi(request, "reports.view");
  if (auth.error) return auth.error;
  const tenantId = auth.session.tenantId;
  if (!tenantId) return serviceErrorResponse(new Error("TENANT_REQUIRED"), "Digital banking unavailable");
  try {
    const res = await withTenant(tenantId, async (client) => {
      let branchId: string | null = null;
      if (auth.session.portal === "BRANCH") {
        const own = await client.query<{ branch_id: string }>(
          `SELECT branch_id FROM banking.employees WHERE tenant_id = $1 AND user_id = $2 LIMIT 1`,
          [tenantId, auth.session.userId],
        );
        branchId = own.rows[0]?.branch_id ?? "00000000-0000-0000-0000-000000000000";
      }

      const [balances, recent] = await Promise.all([
<<<<<<< HEAD
        client.query(
          `SELECT 
             count(*) AS total_accounts,
             count(*) FILTER (WHERE status = 'ACTIVE') AS active_accounts,
             count(*) FILTER (WHERE status = 'FROZEN') AS frozen_accounts,
             sum(ledger_balance_paise) AS total_balance_paise
            FROM public.bank_accounts WHERE tenant_id = $1`,
          [tenantId],
=======
        client.query<{
          total_accounts: string;
          active_accounts: string;
          frozen_accounts: string;
          total_balance_paise: string | null;
        }>(
          `SELECT
             count(*)::text AS total_accounts,
             count(*) FILTER (WHERE status = 'ACTIVE')::text AS active_accounts,
             count(*) FILTER (WHERE status = 'FROZEN')::text AS frozen_accounts,
             coalesce(sum(ledger_balance_paise), 0)::text AS total_balance_paise
           FROM public.bank_accounts
          WHERE tenant_id = $1
            AND ($2::uuid IS NULL OR home_branch_id = $2)`,
          [tenantId, branchId],
>>>>>>> 4fc2fb3e3a9c979f2c2d9540a0f9fb697698b9a6
        ),
        client.query<{
          account_number: string;
          status: string;
          ledger_balance_paise: string;
          opened_at: Date;
          customer_name: string | null;
        }>(
          `SELECT a.account_number, a.status, a.ledger_balance_paise, a.opened_at,
                  c.full_name AS customer_name
           FROM public.bank_accounts a
           LEFT JOIN banking.customers c ON c.tenant_id = a.tenant_id AND c.customer_id = a.customer_id
          WHERE a.tenant_id = $1
            AND ($2::uuid IS NULL OR a.home_branch_id = $2)
          ORDER BY a.opened_at DESC LIMIT 10`,
          [tenantId, branchId],
        ),
      ]);
      const row = balances.rows[0];
      return {
<<<<<<< HEAD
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
=======
        totalAccounts: Number(row?.total_accounts ?? 0),
        activeAccounts: Number(row?.active_accounts ?? 0),
        frozenAccounts: Number(row?.frozen_accounts ?? 0),
        totalBalancePaise: Number(row?.total_balance_paise ?? 0),
        recentAccounts: recent.rows.map((r) => ({
          accountNumber: r.account_number,
          status: r.status,
          balancePaise: Number(r.ledger_balance_paise),
          customerName: r.customer_name,
          openedAt: r.opened_at instanceof Date ? r.opened_at.toISOString() : String(r.opened_at),
>>>>>>> 4fc2fb3e3a9c979f2c2d9540a0f9fb697698b9a6
        })),
      };
    });
    return NextResponse.json({ dashboard: res });
  } catch (error) {
    return serviceErrorResponse(error, "Unable to load digital banking dashboard");
  }
}