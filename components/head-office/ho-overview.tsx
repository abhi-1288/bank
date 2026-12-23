"use client";

import Link from "next/link";
import { AlertTriangle, ArrowRight, Building2, CheckSquare, Landmark, RefreshCw, Users, Wallet } from "lucide-react";
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { usePortalData } from "@/components/banking/portal-data-hook";
import { PortalEmptyState, PortalErrorState, PortalLoadingSkeleton } from "@/components/ui/portal-data-state";
import { StatCard } from "@/components/ui/stat-card";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatDateTime, formatINR } from "@/lib/format";

interface HeadOfficeOverviewPayload {
  stats: {
    totalBranches: number;
    activeBranches: number;
    totalEmployees: number;
    totalCustomers: number;
    pendingKyc: number;
    totalAccounts: number;
    activeAccounts: number;
    totalDepositsBalancePaise: number;
    termDepositsPaise: number;
    activeLoans: number;
    loanOutstandingPaise: number;
    pendingApprovals: number;
    openFraudAlerts: number;
  };
  branchPerformance: Array<{
    branchCode: string;
    name: string;
    city: string;
    employees: number;
    customers: number;
    balancePaise: number;
  }>;
  recentJournals: Array<{
    id: string;
    reference: string;
    channel: string;
    narration: string;
    status: string;
    amountPaise: number;
    postedAt: string;
  }>;
  recentAudits: Array<{
    id: string;
    action: string;
    entityType: string | null;
    entityId: string | null;
    createdAt: string;
  }>;
  generatedAt: string;
}

export function HeadOfficeOverview() {
  const { data, loading, refreshing, error, refresh } = usePortalData<HeadOfficeOverviewPayload>("/api/v1/head-office/overview");

  if (loading && !data) return <PortalLoadingSkeleton cards={8} rows={6} />;
  if (error || !data) {
    return (
      <PortalErrorState
        error={error ?? { message: "No response received.", status: 500, code: "EMPTY_RESPONSE", kind: "error" }}
        onRetry={() => void refresh()}
      />
    );
  }

  const s = data.stats;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-muted">
          Snapshot generated {formatDateTime(data.generatedAt)} · Live PostgreSQL tenant aggregates
        </p>
        <Button size="sm" variant="secondary" onClick={() => void refresh()} disabled={refreshing}>
          <RefreshCw className={`size-3.5 ${refreshing ? "animate-spin" : ""}`} /> Refresh
        </Button>
      </div>

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Branches" value={s.totalBranches} hint={`${s.activeBranches} active`} icon={<Building2 className="size-5" />} />
        <StatCard label="Employees" value={s.totalEmployees} hint="Across all departments" icon={<Users className="size-5" />} />
        <StatCard label="Customers" value={s.totalCustomers} hint={`${s.pendingKyc} pending KYC`} icon={<Users className="size-5" />} tone="success" />
        <StatCard label="Operative balances" value={formatINR(s.totalDepositsBalancePaise, true)} hint={`${s.activeAccounts} active accounts`} icon={<Wallet className="size-5" />} tone="success" />
        <StatCard label="Term deposits (FD/RD)" value={formatINR(s.termDepositsPaise, true)} icon={<Landmark className="size-5" />} />
        <StatCard label="Loan portfolio" value={formatINR(s.loanOutstandingPaise, true)} hint={`${s.activeLoans} active loans`} icon={<Landmark className="size-5" />} tone="warning" />
        <StatCard label="Pending approvals" value={s.pendingApprovals} hint="Maker-checker queue" icon={<CheckSquare className="size-5" />} tone={s.pendingApprovals > 0 ? "warning" : "brand"} />
        <StatCard label="Open fraud alerts" value={s.openFraudAlerts} hint="Compliance review queue" icon={<AlertTriangle className="size-5" />} tone={s.openFraudAlerts > 0 ? "danger" : "success"} />
      </section>

      <div className="grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader title="Branch footprint & volume" subtitle="Employees and customers per branch" />
          <CardBody>
            {data.branchPerformance.length === 0 ? (
              <PortalEmptyState title="No branch records" description="Create branches to view comparative metrics." />
            ) : (
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.branchPerformance}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(100,116,139,0.2)" />
                    <XAxis dataKey="branchCode" tick={{ fontSize: 11 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Bar dataKey="employees" name="Employees" fill="#102A43" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="customers" name="Customers" fill="#0D9488" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardBody>
        </Card>

        <Card>
          <CardHeader
            title="Recent ledger postings"
            subtitle="Balanced double-entry journals"
            action={
              <Link href="/head-office/ledger" className="text-xs font-semibold text-brand hover:underline">
                Open ledger <ArrowRight className="inline size-3" />
              </Link>
            }
          />
          <CardBody>
            {data.recentJournals.length === 0 ? (
              <PortalEmptyState title="No journal entries" description="Posted transactions will appear here automatically." />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-line text-[11px] font-semibold uppercase tracking-wider text-muted">
                      <th className="py-2 pr-2">Ref</th>
                      <th className="py-2 pr-2">Channel</th>
                      <th className="py-2 pr-2 text-right">Amount</th>
                      <th className="py-2 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line/60">
                    {data.recentJournals.map((j) => (
                      <tr key={j.id}>
                        <td className="py-2.5 pr-2">
                          <div className="font-mono font-semibold text-ink">{j.reference}</div>
                          <div className="max-w-[180px] truncate text-[11px] text-muted">{j.narration}</div>
                        </td>
                        <td className="py-2.5 pr-2 text-muted">{j.channel}</td>
                        <td className="tabular py-2.5 pr-2 text-right font-semibold text-ink">{formatINR(j.amountPaise)}</td>
                        <td className="py-2.5 text-right"><StatusBadge status={j.status} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardBody>
        </Card>
      </div>
    </div>
  );
}
