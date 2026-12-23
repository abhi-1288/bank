"use client";

import { AlertTriangle, Download, RefreshCw, ShieldCheck } from "lucide-react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { downloadCsv, usePortalData } from "@/components/banking/portal-data-hook";
import { PortalEmptyState, PortalErrorState, PortalLoadingSkeleton } from "@/components/ui/portal-data-state";
import { StatCard } from "@/components/ui/stat-card";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatDateTime, formatINR } from "@/lib/format";

interface OverviewReportPayload {
  stats: {
    totalBranches: number;
    totalEmployees: number;
    totalCustomers: number;
    totalDepositsBalancePaise: number;
    termDepositsPaise: number;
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
}

export function ReportsConsole() {
  const { data, loading, refreshing, error, refresh } = usePortalData<OverviewReportPayload>("/api/v1/head-office/overview");

  if (loading && !data) return <PortalLoadingSkeleton cards={4} rows={5} />;
  if (error || !data) {
    return (
      <PortalErrorState
        error={error ?? { message: "No response received.", status: 500, code: "EMPTY_RESPONSE", kind: "error" }}
        onRetry={() => void refresh()}
      />
    );
  }

  const exportBranchCsv = () => {
    downloadCsv(
      "branch-mis-report.csv",
      ["Branch Code", "Name", "City", "Employees", "Customers", "Balance (INR)"],
      data.branchPerformance.map((b) => [b.branchCode, b.name, b.city, b.employees, b.customers, (b.balancePaise / 100).toFixed(2)]),
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-muted">MIS summaries generated directly from PostgreSQL</p>
        <div className="flex items-center gap-2">
          <Button size="sm" variant="secondary" onClick={() => void refresh()} disabled={refreshing}>
            <RefreshCw className={`size-3.5 ${refreshing ? "animate-spin" : ""}`} /> Refresh
          </Button>
          <Button size="sm" onClick={exportBranchCsv} disabled={data.branchPerformance.length === 0}>
            <Download className="size-3.5" /> Export CSV
          </Button>
        </div>
      </div>

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Operative deposits" value={formatINR(data.stats.totalDepositsBalancePaise, true)} tone="success" />
        <StatCard label="Term deposits" value={formatINR(data.stats.termDepositsPaise, true)} />
        <StatCard label="Loan outstanding" value={formatINR(data.stats.loanOutstandingPaise, true)} tone="warning" />
        <StatCard label="Customers" value={data.stats.totalCustomers} hint={`${data.stats.totalBranches} branches`} />
      </section>

      <Card>
        <CardHeader title="Branch balance distribution" subtitle="INR deposit volume per branch" />
        <CardBody>
          {data.branchPerformance.length === 0 ? (
            <PortalEmptyState title="No branch MIS data" description="Branch metrics will appear once branches exist." />
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.branchPerformance.map((b) => ({ ...b, balanceRupees: Math.round(b.balancePaise / 100) }))}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(100,116,139,0.2)" />
                  <XAxis dataKey="branchCode" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="balanceRupees" name="Deposits (INR)" fill="#1769AA" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </CardBody>
      </Card>
    </div>
  );
}

interface CompliancePayload {
  fraudAlerts: Array<{
    id: string;
    severity: string;
    rule: string;
    summary: string;
    status: string;
    detectedAt: string;
  }>;
  circulars: Array<{
    id: string;
    code: string;
    title: string;
    category: string;
    publishedAt: string;
  }>;
  audits: Array<{
    id: string;
    action: string;
    entityType: string | null;
    entityId: string | null;
    actorName: string;
    createdAt: string;
  }>;
}

export function ComplianceConsole() {
  const { data, loading, refreshing, error, refresh, mutate } = usePortalData<CompliancePayload>(
    "/api/v1/head-office/compliance",
  );

  if (loading && !data) return <PortalLoadingSkeleton cards={0} rows={6} />;
  if (error || !data) {
    return (
      <PortalErrorState
        error={error ?? { message: "No response received.", status: 500, code: "EMPTY_RESPONSE", kind: "error" }}
        onRetry={() => void refresh()}
      />
    );
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader
          title="AML & fraud alert queue"
          subtitle="Review and disposition risk alerts stored in PostgreSQL"
          action={
            <Button size="sm" variant="secondary" onClick={() => void refresh()} disabled={refreshing}>
              <RefreshCw className={`size-3.5 ${refreshing ? "animate-spin" : ""}`} /> Refresh
            </Button>
          }
        />
        <CardBody>
          {data.fraudAlerts.length === 0 ? (
            <PortalEmptyState title="No fraud alerts" description="No AML or fraud alerts have been raised for this bank." />
          ) : (
            <div className="space-y-2.5">
              {data.fraudAlerts.map((alert) => (
                <div key={alert.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line p-3.5">
                  <div className="flex items-start gap-3">
                    <AlertTriangle className="mt-0.5 size-4 text-amber-600" />
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="text-xs font-semibold text-ink">{alert.rule}</p>
                        <StatusBadge status={alert.severity} />
                        <StatusBadge status={alert.status} />
                      </div>
                      <p className="text-xs text-muted">{alert.summary}</p>
                      <p className="text-[11px] text-muted">{formatDateTime(alert.detectedAt)}</p>
                    </div>
                  </div>
                  {alert.status === "OPEN" ? (
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() =>
                          void mutate(
                            "/api/v1/head-office/compliance",
                            { method: "PATCH", body: { alertId: alert.id, status: "RESOLVED" } },
                            "Alert resolved",
                          )
                        }
                      >
                        <ShieldCheck className="size-3.5" /> Resolve
                      </Button>
                    </div>
                  ) : null}
                </div>
              ))}
            </div>
          )}
        </CardBody>
      </Card>

      <div className="grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader title="Internal circulars" subtitle="Published compliance notices" />
          <CardBody>
            {data.circulars.length === 0 ? (
              <PortalEmptyState title="No circulars published" description="Regulatory and internal circulars will appear here." />
            ) : (
              <ul className="space-y-2.5">
                {data.circulars.map((c) => (
                  <li key={c.id} className="border-b border-line/60 pb-2.5 last:border-0 last:pb-0">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-semibold text-ink">{c.title}</p>
                      <span className="font-mono text-[11px] text-muted">{c.code}</span>
                    </div>
                    <p className="text-[11px] text-muted">{c.category} · {formatDateTime(c.publishedAt)}</p>
                  </li>
                ))}
              </ul>
            )}
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Immutable audit trail" subtitle="Latest security & financial events" />
          <CardBody>
            {data.audits.length === 0 ? (
              <PortalEmptyState title="No audit events" description="Recorded actions will appear here." />
            ) : (
              <ul className="space-y-2.5">
                {data.audits.slice(0, 12).map((a) => (
                  <li key={a.id} className="flex items-start justify-between gap-3 border-b border-line/60 pb-2 last:border-0 last:pb-0">
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-ink">{a.action}</p>
                      <p className="text-[11px] text-muted">{a.actorName} {a.entityType ? `· ${a.entityType}` : ""}</p>
                    </div>
                    <span className="shrink-0 text-[11px] text-muted">{formatDateTime(a.createdAt)}</span>
                  </li>
                ))}
              </ul>
            )}
          </CardBody>
        </Card>
      </div>
    </div>
  );
}
