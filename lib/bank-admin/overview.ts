import "server-only";
import { withTenant } from "@/lib/db/pool";
import { readAuditEvents } from "@/lib/bank-admin/audit";

export interface BankAdminOverviewData {
  source: {
    mode: "POSTGRESQL";
    syntheticIncluded: false;
    note: string;
    modules: Array<{ name: string; phase: string; status: "LIVE" | "NOT_IMPLEMENTED"; note: string }>;
  };
  stats: {
    totalBranches: number;
    activeBranches: number;
    totalEmployees: number;
    totalCustomers: number;
    savingsAccountCount: number;
    currentAccountCount: number;
    totalActiveAccounts: number;
    totalFdDepositsPaise: number;
    totalRdDepositsPaise: number;
    activeLoans: number;
    pendingApprovals: number;
    pendingKycApplications: number;
    todayTransactions: number;
    todayDepositsPaise: number;
    todayWithdrawalsPaise: number;
  };
  charts: {
    branchPerformance: Array<{
      branchId: string;
      branchCode: string;
      branchName: string;
      city: string;
      status: string;
      employees: number;
      customers: number;
      accounts: number;
    }>;
    customerGrowth: Array<{ month: string; customers: number }>;
    accountOpening: Array<{ month: string; accounts: number }>;
  };
  pendingApprovals: Array<{
    id: string;
    title: string;
    actionType: string;
    makerName: string | null;
    branchId: string | null;
    amountPaise: number | null;
    status: string;
    createdAt: string;
  }>;
  recentBankingActivities: Array<{
    id: string;
    action: string;
    entityType: string | null;
    entityId: string | null;
    actorName: string | null;
    createdAt: string;
  }>;
  recentEmployeeActivities: Array<{
    id: string;
    action: string;
    entityId: string | null;
    actorName: string | null;
    createdAt: string;
  }>;
  generatedAt: string;
}

/** All metrics are computed from the authenticated tenant's PostgreSQL data. */
export async function getBankAdminOverview(tenantId: string): Promise<BankAdminOverviewData> {
  const core = await withTenant(tenantId, async (client) => {
    const [counts, accountTypes, deposits, loans, approvals, branchPerformance, customerGrowth, accountOpening, pendingApprovals, journalTotals] =
      await Promise.all([
        client.query<{
          total_branches: string;
          active_branches: string;
          total_employees: string;
          total_customers: string;
          pending_kyc: string;
          total_active_accounts: string;
        }>(
          `SELECT
             (SELECT count(*) FROM banking.branches WHERE tenant_id = $1) AS total_branches,
             (SELECT count(*) FROM banking.branches WHERE tenant_id = $1 AND status = 'ACTIVE') AS active_branches,
             (SELECT count(*) FROM banking.employees WHERE tenant_id = $1) AS total_employees,
             (SELECT count(*) FROM banking.customers WHERE tenant_id = $1 AND is_synthetic = false) AS total_customers,
             (SELECT count(*) FROM banking.customers WHERE tenant_id = $1 AND is_synthetic = false AND status = 'KYC_PENDING') AS pending_kyc,
             (SELECT count(*) FROM public.bank_accounts WHERE tenant_id = $1 AND status = 'ACTIVE') AS total_active_accounts`,
          [tenantId],
        ),
        client.query<{ category: string; product_type_code: string; code: string; name: string; account_count: string }>(
          `SELECT p.category, p.product_type_code, p.code, p.name,
                  (SELECT count(*) FROM public.bank_accounts a
                    WHERE a.tenant_id = p.tenant_id AND a.product_id = p.id AND a.status = 'ACTIVE') AS account_count
             FROM public.banking_products p
            WHERE p.tenant_id = $1`,
          [tenantId],
        ),
        client.query<{ fd_paise: string; rd_paise: string }>(
          `SELECT
             COALESCE(sum(principal_or_installment_paise) FILTER (WHERE upper(type) LIKE '%FD%' OR upper(type) LIKE '%FIXED%'), 0) AS fd_paise,
             COALESCE(sum(principal_or_installment_paise) FILTER (WHERE upper(type) LIKE '%RD%' OR upper(type) LIKE '%RECURRING%'), 0) AS rd_paise
            FROM public.deposits
           WHERE tenant_id = $1 AND status = 'ACTIVE'`,
          [tenantId],
        ),
        client.query<{ active_loans: string }>(
          `SELECT count(*) AS active_loans
             FROM public.loans
            WHERE tenant_id = $1 AND status IN ('ACTIVE', 'DISBURSED')`,
          [tenantId],
        ),
        client.query<{ pending_approvals: string }>(
          `SELECT count(*) AS pending_approvals
             FROM public.approval_requests
            WHERE tenant_id = $1 AND status = 'PENDING'`,
          [tenantId],
        ),
        client.query<{
          branch_id: string;
          branch_code: string;
          name: string;
          city: string;
          status: string;
          employees: string;
          customers: string;
          accounts: string;
        }>(
          `SELECT b.branch_id, b.branch_code, b.name, b.city, b.status,
                  (SELECT count(*) FROM banking.employees e WHERE e.tenant_id = b.tenant_id AND e.branch_id = b.branch_id) AS employees,
                  (SELECT count(*) FROM banking.customers c WHERE c.tenant_id = b.tenant_id AND c.primary_branch_id = b.branch_id AND c.is_synthetic = false) AS customers,
                  (SELECT count(*) FROM public.bank_accounts a WHERE a.tenant_id = b.tenant_id AND a.home_branch_id = b.branch_id) AS accounts
             FROM banking.branches b
            WHERE b.tenant_id = $1
            ORDER BY b.branch_code`,
          [tenantId],
        ),
        client.query<{ month: string; customers: string }>(
          `SELECT to_char(date_trunc('month', created_at), 'YYYY-MM') AS month, count(*) AS customers
             FROM banking.customers
            WHERE tenant_id = $1 AND is_synthetic = false
              AND created_at >= date_trunc('month', now()) - interval '5 months'
            GROUP BY 1 ORDER BY 1`,
          [tenantId],
        ),
        client.query<{ month: string; accounts: string }>(
          `SELECT to_char(date_trunc('month', opened_at), 'YYYY-MM') AS month, count(*) AS accounts
             FROM public.bank_accounts
            WHERE tenant_id = $1
              AND opened_at >= date_trunc('month', now()) - interval '5 months'
            GROUP BY 1 ORDER BY 1`,
          [tenantId],
        ),
        client.query<{
          id: string;
          title: string;
          action_type: string;
          maker_name: string | null;
          branch_id: string | null;
          amount_paise: string | null;
          status: string;
          created_at: Date;
        }>(
          `SELECT id, title, action_type, maker_name, branch_id, amount_paise, status, created_at
             FROM public.approval_requests
            WHERE tenant_id = $1 AND status = 'PENDING'
            ORDER BY created_at DESC LIMIT 10`,
          [tenantId],
        ),
        client.query<{ today_transactions: string; today_deposits_paise: string; today_withdrawals_paise: string }>(
          `SELECT
             (SELECT count(*) FROM public.journal_entries
               WHERE tenant_id = $1 AND status = 'POSTED' AND posted_at >= current_date) AS today_transactions,
             COALESCE((SELECT sum(l.credit_paise)
                FROM public.journal_lines l
                JOIN public.journal_entries j ON j.tenant_id = l.tenant_id AND j.id = l.journal_id
               WHERE l.tenant_id = $1 AND j.status = 'POSTED' AND j.posted_at >= current_date
                 AND l.account_number IS NOT NULL), 0) AS today_deposits_paise,
             COALESCE((SELECT sum(l.debit_paise)
                FROM public.journal_lines l
                JOIN public.journal_entries j ON j.tenant_id = l.tenant_id AND j.id = l.journal_id
               WHERE l.tenant_id = $1 AND j.status = 'POSTED' AND j.posted_at >= current_date
                 AND l.account_number IS NOT NULL), 0) AS today_withdrawals_paise`,
          [tenantId],
        ),
      ]);

    const isSavings = (p: { category: string; product_type_code: string; code: string; name: string }) =>
      p.product_type_code === "01" || /sav/i.test(p.code) || /savings/i.test(p.name);
    const isCurrent = (p: { category: string; product_type_code: string; code: string; name: string }) =>
      p.product_type_code === "02" || /cur/i.test(p.code) || /current/i.test(p.name);

    const c = counts.rows[0];
    return {
      stats: {
        totalBranches: Number(c.total_branches),
        activeBranches: Number(c.active_branches),
        totalEmployees: Number(c.total_employees),
        totalCustomers: Number(c.total_customers),
        savingsAccountCount: accountTypes.rows.filter(isSavings).reduce((sum, p) => sum + Number(p.account_count), 0),
        currentAccountCount: accountTypes.rows.filter(isCurrent).reduce((sum, p) => sum + Number(p.account_count), 0),
        totalActiveAccounts: Number(c.total_active_accounts),
        totalFdDepositsPaise: Number(deposits.rows[0]?.fd_paise ?? 0),
        totalRdDepositsPaise: Number(deposits.rows[0]?.rd_paise ?? 0),
        activeLoans: Number(loans.rows[0]?.active_loans ?? 0),
        pendingApprovals: Number(approvals.rows[0]?.pending_approvals ?? 0),
        pendingKycApplications: Number(c.pending_kyc),
        todayTransactions: Number(journalTotals.rows[0]?.today_transactions ?? 0),
        todayDepositsPaise: Number(journalTotals.rows[0]?.today_deposits_paise ?? 0),
        todayWithdrawalsPaise: Number(journalTotals.rows[0]?.today_withdrawals_paise ?? 0),
      },
      charts: {
        branchPerformance: branchPerformance.rows.map((r) => ({
          branchId: r.branch_id,
          branchCode: r.branch_code,
          branchName: r.name,
          city: r.city,
          status: r.status,
          employees: Number(r.employees),
          customers: Number(r.customers),
          accounts: Number(r.accounts),
        })),
        customerGrowth: customerGrowth.rows.map((r) => ({ month: r.month, customers: Number(r.customers) })),
        accountOpening: accountOpening.rows.map((r) => ({ month: r.month, accounts: Number(r.accounts) })),
      },
      pendingApprovals: pendingApprovals.rows.map((r) => ({
        id: r.id,
        title: r.title,
        actionType: r.action_type,
        makerName: r.maker_name,
        branchId: r.branch_id,
        amountPaise: r.amount_paise === null ? null : Number(r.amount_paise),
        status: r.status,
        createdAt: r.created_at.toISOString(),
      })),
    };
  });

  const [recentBankingActivities, recentEmployeeActivities] = await Promise.all([
    readAuditEvents(tenantId, { limit: 10 }),
    readAuditEvents(tenantId, { limit: 10, entityType: "EMPLOYEE" }),
  ]);

  return {
    source: {
      mode: "POSTGRESQL",
      syntheticIncluded: false,
      note: "All figures are live tenant-scoped PostgreSQL counts; synthetic/sandbox records are excluded.",
      modules: [
        { name: "Branches & Employees", phase: "Phase A", status: "LIVE", note: "CRUD, transfer, promotion, sessions, audit" },
        { name: "Deposits & Loans", phase: "Phase D/E", status: "NOT_IMPLEMENTED", note: "Counts read from live tables; no posting UI yet" },
        { name: "Transactions & Statements", phase: "Phase D", status: "NOT_IMPLEMENTED", note: "Double-entry ledger UI not yet built" },
        { name: "Approval Center", phase: "Phase C", status: "NOT_IMPLEMENTED", note: "Pending items shown; decision actions not yet built" },
      ],
    },
    stats: core.stats,
    charts: core.charts,
    pendingApprovals: core.pendingApprovals,
    recentBankingActivities: recentBankingActivities.map((e) => ({
      id: e.id,
      action: e.action,
      entityType: e.entityType,
      entityId: e.entityId,
      actorName: e.actorName,
      createdAt: e.createdAt,
    })),
    recentEmployeeActivities: recentEmployeeActivities.map((e) => ({
      id: e.id,
      action: e.action,
      entityId: e.entityId,
      actorName: e.actorName,
      createdAt: e.createdAt,
    })),
    generatedAt: new Date().toISOString(),
  };
}
