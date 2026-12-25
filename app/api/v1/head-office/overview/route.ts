import { NextRequest, NextResponse } from "next/server";
import { authorizeApi } from "@/lib/auth/access";
import { withTenant } from "@/lib/db/pool";
import { serviceErrorResponse } from "@/lib/http/service-error";

export async function GET(request: NextRequest) {
  const auth = await authorizeApi(request, "portal.head_office.access");
  if (auth.error) return auth.error;
  const tenantId = auth.session.tenantId;
  if (!tenantId) return serviceErrorResponse(new Error("TENANT_REQUIRED"), "Head Office overview unavailable");

  try {
    const data = await withTenant(tenantId, async (client) => {
      const [
        branchCount,
        empCount,
        custCount,
        acctStats,
        depStats,
        loanStats,
        approvalCount,
        alertCount,
        branchPerf,
        recentTxns,
        recentAudits,
      ] = await Promise.all([
        client.query<{ total: string; active: string }>(
          `SELECT count(*)::text AS total, count(*) FILTER (WHERE status = 'ACTIVE')::text AS active FROM banking.branches WHERE tenant_id = $1`,
          [tenantId],
        ),
        client.query<{ total: string }>(
          `SELECT count(*)::text AS total FROM banking.employees WHERE tenant_id = $1`,
          [tenantId],
        ),
        client.query<{ total: string; kyc_pending: string }>(
          `SELECT count(*)::text AS total, count(*) FILTER (WHERE status = 'KYC_PENDING')::text AS kyc_pending
             FROM banking.customers WHERE tenant_id = $1 AND coalesce(is_synthetic, false) = false`,
          [tenantId],
        ),
        client.query<{ total: string; active: string; total_balance_paise: string }>(
          `SELECT count(*)::text AS total,
                  count(*) FILTER (WHERE status = 'ACTIVE')::text AS active,
                  coalesce(sum(ledger_balance_paise), 0)::text AS total_balance_paise
             FROM public.bank_accounts WHERE tenant_id = $1`,
          [tenantId],
        ),
        client.query<{ total_paise: string }>(
          `SELECT coalesce(sum(principal_or_installment_paise), 0)::text AS total_paise
             FROM public.deposits WHERE tenant_id = $1 AND status = 'ACTIVE'`,
          [tenantId],
        ),
        client.query<{ active_count: string; outstanding_paise: string }>(
          `SELECT count(*) FILTER (WHERE status IN ('ACTIVE', 'DISBURSED'))::text AS active_count,
                  coalesce(sum(outstanding_paise) FILTER (WHERE status IN ('ACTIVE', 'DISBURSED')), 0)::text AS outstanding_paise
             FROM public.loans WHERE tenant_id = $1`,
          [tenantId],
        ),
        client.query<{ pending: string }>(
          `SELECT count(*)::text AS pending FROM public.approval_requests WHERE tenant_id = $1 AND status = 'PENDING'`,
          [tenantId],
        ),
        client.query<{ open_alerts: string }>(
          `SELECT count(*)::text AS open_alerts FROM public.fraud_alerts WHERE tenant_id = $1 AND status = 'OPEN'`,
          [tenantId],
        ),
        client.query<{
          branch_code: string;
          name: string;
          city: string | null;
          employees: string;
          customers: string;
          balance_paise: string;
        }>(
          `SELECT b.branch_code, b.name, b.city,
                  (SELECT count(*) FROM banking.employees e WHERE e.tenant_id = b.tenant_id AND e.branch_id = b.branch_id)::text AS employees,
                  (SELECT count(*) FROM banking.customers c WHERE c.tenant_id = b.tenant_id AND c.primary_branch_id = b.branch_id)::text AS customers,
                  coalesce((SELECT sum(a.ledger_balance_paise) FROM public.bank_accounts a WHERE a.tenant_id = b.tenant_id AND a.home_branch_id = b.branch_id), 0)::text AS balance_paise
             FROM banking.branches b
            WHERE b.tenant_id = $1
            ORDER BY b.branch_code ASC
            LIMIT 12`,
          [tenantId],
        ),
        client.query<{
          id: string;
          reference: string;
          channel: string;
          narration: string;
          status: string;
          posted_at: Date;
          amount_paise: string;
        }>(
          `SELECT j.id, j.reference, j.channel, j.narration, j.status, j.posted_at,
                  coalesce((SELECT sum(l.debit_paise) FROM public.journal_lines l WHERE l.tenant_id = j.tenant_id AND l.journal_id = j.id), 0)::text AS amount_paise
             FROM public.journal_entries j
            WHERE j.tenant_id = $1
            ORDER BY j.posted_at DESC
            LIMIT 10`,
          [tenantId],
        ),
        client.query<{
          event_id: string;
          action: string;
          entity_type: string | null;
          entity_id: string | null;
          created_at: Date;
        }>(
          `SELECT event_id, action, entity_type, entity_id, created_at
             FROM banking.audit_events
            WHERE tenant_id = $1
            ORDER BY created_at DESC
            LIMIT 10`,
          [tenantId],
        ),
      ]);

      return {
        stats: {
          totalBranches: Number(branchCount.rows[0]?.total ?? 0),
          activeBranches: Number(branchCount.rows[0]?.active ?? 0),
          totalEmployees: Number(empCount.rows[0]?.total ?? 0),
          totalCustomers: Number(custCount.rows[0]?.total ?? 0),
          pendingKyc: Number(custCount.rows[0]?.kyc_pending ?? 0),
          totalAccounts: Number(acctStats.rows[0]?.total ?? 0),
          activeAccounts: Number(acctStats.rows[0]?.active ?? 0),
          totalDepositsBalancePaise: Number(acctStats.rows[0]?.total_balance_paise ?? 0),
          termDepositsPaise: Number(depStats.rows[0]?.total_paise ?? 0),
          activeLoans: Number(loanStats.rows[0]?.active_count ?? 0),
          loanOutstandingPaise: Number(loanStats.rows[0]?.outstanding_paise ?? 0),
          pendingApprovals: Number(approvalCount.rows[0]?.pending ?? 0),
          openFraudAlerts: Number(alertCount.rows[0]?.open_alerts ?? 0),
        },
        branchPerformance: branchPerf.rows.map((r) => ({
          branchCode: r.branch_code,
          name: r.name,
          city: r.city ?? "—",
          employees: Number(r.employees),
          customers: Number(r.customers),
          balancePaise: Number(r.balance_paise),
        })),
        recentJournals: recentTxns.rows.map((r) => ({
          id: r.id,
          reference: r.reference,
          channel: r.channel,
          narration: r.narration,
          status: r.status,
          amountPaise: Number(r.amount_paise),
          postedAt: r.posted_at instanceof Date ? r.posted_at.toISOString() : String(r.posted_at),
        })),
        recentAudits: recentAudits.rows.map((r) => ({
          id: r.event_id,
          action: r.action,
          entityType: r.entity_type,
          entityId: r.entity_id,
          createdAt: r.created_at instanceof Date ? r.created_at.toISOString() : String(r.created_at),
        })),
        generatedAt: new Date().toISOString(),
      };
    });

    return NextResponse.json(data);
  } catch (error) {
    return serviceErrorResponse(error, "Unable to load Head Office overview");
  }
}
