"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  Activity,
  ArrowRight,
  BadgeCheck,
  Building2,
  CreditCard,
  Database,
  Landmark,
  RefreshCw,
  Users,
  Wallet,
} from "lucide-react";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { StatCard } from "@/components/ui/stat-card";
import { Button } from "@/components/ui/button";
import { Alert, Skeleton } from "@/components/ui/feedback";
import { StatusBadge } from "@/components/ui/badge";
import { apiFetch } from "@/lib/http/client";
import { formatDateTime, formatINR } from "@/lib/format";
import type { BankAdminOverviewData } from "@/lib/bank-admin/overview";

const QUICK_ACTIONS = [
  { label: "Create branch", href: "/bank-admin/branches?action=create", permission: "tenant.branch.create", icon: Building2 },
  { label: "Create employee", href: "/bank-admin/employees?action=create", permission: "tenant.employee.create", icon: Users },
  { label: "Configure banking product", href: "/bank-admin/products", permission: "tenant.product.manage", icon: Wallet },
  { label: "Configure approval rules", href: "/bank-admin/approval-rules", permission: "tenant.workflow.manage", icon: BadgeCheck },
  { label: "View customers", href: "/bank-admin/customers", permission: "tenant.customer.read", icon: CreditCard },
  { label: "View reports", href: "/bank-admin/reports", permission: "reports.view", icon: Activity },
];

export function BankAdminOverview({ permissions = [] }: { permissions?: string[] }) {
  const [data, setData] = useState<BankAdminOverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    await Promise.resolve();
    setLoading(true);
    setError(null);
    try {
      setData(await apiFetch<BankAdminOverviewData>("/api/v1/bank-admin/overview"));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load bank overview.");
      setData(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    queueMicrotask(() => void load());
  }, [load]);

  if (loading && !data) {
    return (
      <div className="space-y-5">
        <Skeleton className="h-16 w-full" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-28" />)}
        </div>
        <Skeleton className="h-72" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <Alert tone="danger" title="Unable to load PostgreSQL dashboard">
        <pre className="whitespace-pre-wrap font-mono text-xs">{error ?? "No response from server."}</pre>
        <Button size="sm" variant="secondary" className="mt-3" onClick={() => void load()}>
          <RefreshCw className="size-3.5" /> Retry
        </Button>
      </Alert>
    );
  }

  const s = data.stats;
  const visibleActions = QUICK_ACTIONS.filter((a) => permissions.includes(a.permission));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-brand/20 bg-brand/5 px-4 py-3">
        <div className="flex items-center gap-3">
          <span className="grid size-9 place-items-center rounded-lg bg-brand/10 text-brand">
            <Database className="size-4" />
          </span>
          <div>
            <p className="text-xs font-semibold text-ink">PostgreSQL live data · no sandbox data</p>
            <p className="text-[11px] text-muted">{data.source.note}</p>
          </div>
        </div>
        <Button size="sm" variant="secondary" onClick={() => void load()} disabled={loading}>
          <RefreshCw className={`size-3.5 ${loading ? "animate-spin" : ""}`} /> Refresh
        </Button>
      </div>

      <section aria-label="Quick actions">
        <div className="flex flex-wrap items-center gap-2">
          {visibleActions.map((action) => {
            const Icon = action.icon;
            return (
              <Link
                key={action.href}
                href={action.href}
                className="inline-flex h-9 items-center gap-2 rounded-xl border border-line bg-surface px-3.5 text-xs font-semibold text-ink shadow-sm transition-colors hover:border-brand/40 hover:bg-surface2"
              >
                <Icon className="size-3.5 text-brand" /> {action.label}
              </Link>
            );
          })}
          {visibleActions.length === 0 ? (
            <p className="text-xs text-muted">No quick-action permissions assigned to this administrator.</p>
          ) : null}
        </div>
      </section>

      <section aria-label="Key banking statistics" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Total branches" value={s.totalBranches} hint={`${s.activeBranches} active`} icon={<Building2 className="size-5" />} />
        <StatCard label="Total employees" value={s.totalEmployees} hint="Bank staff directory" icon={<Users className="size-5" />} />
        <StatCard label="Total customers" value={s.totalCustomers} hint="Real customers (synthetic excluded)" icon={<BadgeCheck className="size-5" />} tone="success" />
        <StatCard label="Total active accounts" value={s.totalActiveAccounts} hint={`${s.savingsAccountCount} savings · ${s.currentAccountCount} current`} icon={<Wallet className="size-5" />} />
        <StatCard label="Savings accounts" value={s.savingsAccountCount} icon={<Wallet className="size-5" />} />
        <StatCard label="Current accounts" value={s.currentAccountCount} icon={<Wallet className="size-5" />} />
        <StatCard label="Total FD deposits" value={formatINR(s.totalFdDepositsPaise, true)} hint="Phase D/E posting not yet enabled" icon={<Landmark className="size-5" />} tone="success" />
        <StatCard label="Total RD deposits" value={formatINR(s.totalRdDepositsPaise, true)} hint="Phase D/E posting not yet enabled" icon={<Landmark className="size-5" />} tone="success" />
        <StatCard label="Active loans" value={s.activeLoans} hint="Phase E disbursal not yet enabled" icon={<CreditCard className="size-5" />} tone="warning" />
        <StatCard label="Pending approvals" value={s.pendingApprovals} hint="Approval Center (Phase C)" icon={<BadgeCheck className="size-5" />} tone="warning" />
        <StatCard label="Pending KYC applications" value={s.pendingKycApplications} hint="KYC verification (Phase B)" icon={<BadgeCheck className="size-5" />} tone="warning" />
        <StatCard label="Today's transactions" value={s.todayTransactions} hint="Posted double-entry journals" icon={<Activity className="size-5" />} />
        <StatCard label="Today's deposits" value={formatINR(s.todayDepositsPaise, true)} hint="Credits to customer accounts" icon={<Wallet className="size-5" />} tone="success" />
        <StatCard label="Today's withdrawals" value={formatINR(s.todayWithdrawalsPaise, true)} hint="Debits from customer accounts" icon={<Wallet className="size-5" />} tone="danger" />
      </section>

      <section aria-label="Implementation status" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {data.source.modules.map((module) => (
          <div key={module.name} className="rounded-xl border border-line bg-surface px-4 py-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-ink">{module.name}</p>
              <StatusBadge status={module.status} />
            </div>
            <p className="mt-1 text-[11px] text-muted">{module.phase} · {module.note}</p>
          </div>
        ))}
      </section>

      <div className="grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader title="Branch performance" subtitle="Employees, customers and accounts by branch (PostgreSQL)" />
          <CardBody>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.charts.branchPerformance}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.25)" />
                  <XAxis dataKey="branchCode" tick={{ fontSize: 11 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar dataKey="employees" fill="#0f3d6e" name="Employees" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="customers" fill="#0d9488" name="Customers" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="accounts" fill="#10b981" name="Accounts" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Customer growth" subtitle="New real customers by month" />
          <CardBody>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={data.charts.customerGrowth}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.25)" />
                  <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Line type="monotone" dataKey="customers" stroke="#0d9488" strokeWidth={2.5} dot={{ r: 3 }} name="New customers" />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Account opening" subtitle="Accounts opened by month" />
          <CardBody>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.charts.accountOpening}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.25)" />
                  <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="accounts" fill="#134e9b" name="Accounts opened" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Pending approvals" subtitle="Requests waiting for a decision" action={<Link href="/bank-admin/approvals" className="text-xs font-semibold text-brand hover:underline">Open Approval Center <ArrowRight className="inline size-3" /></Link>} />
          <CardBody className="space-y-3">
            {data.pendingApprovals.length === 0 ? (
              <p className="text-sm text-muted">No pending approval requests in PostgreSQL.</p>
            ) : (
              data.pendingApprovals.map((item) => (
                <div key={item.id} className="flex items-start justify-between gap-3 rounded-lg border border-line px-3 py-2.5">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-ink">{item.title}</p>
                    <p className="text-xs text-muted">{item.actionType} · {item.makerName ?? "Unknown maker"} · {formatDateTime(item.createdAt)}</p>
                  </div>
                  {item.amountPaise !== null ? <span className="text-xs font-semibold text-ink">{formatINR(item.amountPaise)}</span> : null}
                </div>
              ))
            )}
          </CardBody>
        </Card>
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader title="Recent banking activities" subtitle="Latest tenant audit events" />
          <CardBody className="space-y-2.5">
            {data.recentBankingActivities.length === 0 ? (
              <p className="text-sm text-muted">No audit events recorded yet.</p>
            ) : (
              data.recentBankingActivities.map((item) => (
                <div key={item.id} className="flex items-center justify-between gap-3 border-b border-line/60 pb-2 last:border-0 last:pb-0">
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-ink">{item.action.replaceAll(".", " · ")}</p>
                    <p className="text-[11px] text-muted">{item.actorName ?? "System"} {item.entityId ? `· ${item.entityId}` : ""}</p>
                  </div>
                  <span className="shrink-0 text-[11px] text-muted">{formatDateTime(item.createdAt)}</span>
                </div>
              ))
            )}
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Recent employee activities" subtitle="Employee identity, transfer and promotion events" />
          <CardBody className="space-y-2.5">
            {data.recentEmployeeActivities.length === 0 ? (
              <p className="text-sm text-muted">No employee events recorded yet.</p>
            ) : (
              data.recentEmployeeActivities.map((item) => (
                <div key={item.id} className="flex items-center justify-between gap-3 border-b border-line/60 pb-2 last:border-0 last:pb-0">
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-ink">{item.action.replaceAll(".", " · ")}</p>
                    <p className="text-[11px] text-muted">{item.actorName ?? "System"} {item.entityId ? `· ${item.entityId}` : ""}</p>
                  </div>
                  <span className="shrink-0 text-[11px] text-muted">{formatDateTime(item.createdAt)}</span>
                </div>
              ))
            )}
          </CardBody>
        </Card>
      </div>
      <p className="text-right text-[11px] text-muted">Snapshot generated {formatDateTime(data.generatedAt)}</p>
    </div>
  );
}
