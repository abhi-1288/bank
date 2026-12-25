import { NextRequest, NextResponse } from "next/server";
import { authorizeApi } from "@/lib/auth/access";
import { withTenant } from "@/lib/db/pool";
import { serviceErrorResponse } from "@/lib/http/service-error";

export async function GET(request: NextRequest) {
  const auth = await authorizeApi(request, "portal.branch.access");
  if (auth.error) return auth.error;
  const tenantId = auth.session.tenantId;
  if (!tenantId) return serviceErrorResponse(new Error("TENANT_REQUIRED"), "Branch overview unavailable");

  try {
    const data = await withTenant(tenantId, async (client) => {
      const empRes = await client.query<{ branch_id: string | null; employee_no: string | null }>(
        `SELECT branch_id, employee_no FROM banking.employees WHERE tenant_id = $1 AND user_id = $2 LIMIT 1`,
        [tenantId, auth.session.userId],
      );
      const branchId = empRes.rows[0]?.branch_id ?? null;

      let branchInfo: {
        branch_id: string;
        branch_code: string;
        name: string;
        ifsc: string;
        city: string | null;
        status: string;
      } | null = null;

      if (branchId) {
        const bRes = await client.query<{
          branch_id: string;
          branch_code: string;
          name: string;
          ifsc: string;
          city: string | null;
          status: string;
        }>(
          `SELECT branch_id, branch_code, name, ifsc, city, status
             FROM banking.branches WHERE tenant_id = $1 AND branch_id = $2 LIMIT 1`,
          [tenantId, branchId],
        );
        branchInfo = bRes.rows[0] ?? null;
      }

      const scopeBranch = branchId ?? "00000000-0000-0000-0000-000000000000";
      const [custStats, acctStats, tillRes, pendingApprovals, openDisputes, recentTxns] = await Promise.all([
        client.query<{ total: string; kyc_pending: string }>(
          `SELECT count(*)::text AS total,
                  count(*) FILTER (WHERE status = 'KYC_PENDING')::text AS kyc_pending
             FROM banking.customers
            WHERE tenant_id = $1 AND primary_branch_id = $2 AND coalesce(is_synthetic, false) = false`,
          [tenantId, scopeBranch],
        ),
        client.query<{ total: string; balance_paise: string }>(
          `SELECT count(*)::text AS total, coalesce(sum(ledger_balance_paise), 0)::text AS balance_paise
             FROM public.bank_accounts WHERE tenant_id = $1 AND home_branch_id = $2`,
          [tenantId, scopeBranch],
        ),
        client.query<{
          id: string;
          teller_name: string;
          opening_balance_paise: string;
          receipts_paise: string;
          payments_paise: string;
          closing_balance_paise: string;
          status: string;
        }>(
          `SELECT id, teller_name, opening_balance_paise, receipts_paise, payments_paise, closing_balance_paise, status
             FROM public.cash_tills WHERE tenant_id = $1 AND branch_id = $2 ORDER BY updated_at DESC LIMIT 5`,
          [tenantId, scopeBranch],
        ),
        client.query<{ pending: string }>(
          `SELECT count(*)::text AS pending
             FROM public.approval_requests WHERE tenant_id = $1 AND (branch_id = $2 OR branch_id IS NULL) AND status = 'PENDING'`,
          [tenantId, scopeBranch],
        ),
        client.query<{ open_count: string }>(
          `SELECT count(*)::text AS open_count
             FROM public.disputes WHERE tenant_id = $1 AND (branch_id = $2 OR branch_id IS NULL) AND status = 'OPEN'`,
          [tenantId, scopeBranch],
        ),
        client.query<{
          id: string;
          reference: string;
          channel: string;
          narration: string;
          status: string;
          posted_at: Date;
        }>(
          `SELECT id, reference, channel, narration, status, posted_at
             FROM public.journal_entries WHERE tenant_id = $1 AND branch_id = $2 ORDER BY posted_at DESC LIMIT 8`,
          [tenantId, scopeBranch],
        ),
      ]);

      return {
        branch: branchInfo
          ? {
              id: branchInfo.branch_id,
              code: branchInfo.branch_code,
              name: branchInfo.name,
              ifsc: branchInfo.ifsc,
              city: branchInfo.city ?? "—",
              status: branchInfo.status,
            }
          : null,
        employeeNo: empRes.rows[0]?.employee_no ?? null,
        stats: {
          branchCustomers: Number(custStats.rows[0]?.total ?? 0),
          pendingKyc: Number(custStats.rows[0]?.kyc_pending ?? 0),
          branchAccounts: Number(acctStats.rows[0]?.total ?? 0),
          branchDepositsPaise: Number(acctStats.rows[0]?.balance_paise ?? 0),
          pendingApprovals: Number(pendingApprovals.rows[0]?.pending ?? 0),
          openDisputes: Number(openDisputes.rows[0]?.open_count ?? 0),
        },
        tills: tillRes.rows.map((t) => ({
          id: t.id,
          tellerName: t.teller_name,
          openingBalancePaise: Number(t.opening_balance_paise),
          receiptsPaise: Number(t.receipts_paise),
          paymentsPaise: Number(t.payments_paise),
          closingBalancePaise: Number(t.closing_balance_paise),
          status: t.status,
        })),
        recentJournals: recentTxns.rows.map((j) => ({
          id: j.id,
          reference: j.reference,
          channel: j.channel,
          narration: j.narration,
          status: j.status,
          postedAt: j.posted_at instanceof Date ? j.posted_at.toISOString() : String(j.posted_at),
        })),
        generatedAt: new Date().toISOString(),
      };
    });
    return NextResponse.json(data);
  } catch (error) {
    return serviceErrorResponse(error, "Unable to load branch overview");
  }
}
