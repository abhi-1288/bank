"use client";

import Link from "next/link";
import {
  ArrowRight,
  Banknote,
  Building2,
  CheckSquare,
  Headphones,
  RefreshCw,
  ShieldCheck,
  UserPlus,
  Users,
  Wallet,
} from "lucide-react";
import { usePortalData } from "@/components/banking/portal-data-hook";
import { PortalEmptyState, PortalErrorState, PortalLoadingSkeleton } from "@/components/ui/portal-data-state";
import { StatCard } from "@/components/ui/stat-card";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatDateTime, formatINR } from "@/lib/format";

interface BranchOverviewPayload {
  branch: {
    id: string;
    code: string;
    name: string;
    ifsc: string;
    city: string;
    status: string;
  } | null;
  employeeNo: string | null;
  stats: {
    branchCustomers: number;
    pendingKyc: number;
    branchAccounts: number;
    branchDepositsPaise: number;
    pendingApprovals: number;
    openDisputes: number;
  };
  tills: Array<{
    id: string;
    tellerName: string;
    openingBalancePaise: number;
    receiptsPaise: number;
    paymentsPaise: number;
    closingBalancePaise: number;
    status: string;
  }>;
  recentJournals: Array<{
    id: string;
    reference: string;
    channel: string;
    narration: string;
    status: string;
    postedAt: string;
  }>;
  generatedAt: string;
}

export function BranchOverview({ permissions = [] }: { permissions?: string[] }) {
  const { data, loading, refreshing, error, refresh } = usePortalData<BranchOverviewPayload>("/api/v1/branch/overview");

  const quickActions = [
    {
      href: "/branch/customers/new",
      title: "Register customer",
      desc: "Multi-step CIF & KYC packet onboarding",
      icon: UserPlus,
      show: permissions.includes("tenant.customer.create"),
    },
    {
      href: "/branch/accounts/open",
      title: "Open account",
      desc: "Savings, Current, Salary, FD, RD products",
      icon: Wallet,
      show: permissions.includes("tenant.account.create"),
    },
    {
      href: "/branch/customers",
      title: "Customer directory",
      desc: "Search CIF & open Customer 360 profiles",
      icon: Users,
      show: permissions.includes("tenant.customer.read"),
    },
    {
      href: "/branch/kyc",
      title: "KYC verification",
      desc: "Approve or reject pending KYC packets",
      icon: ShieldCheck,
      show: permissions.includes("tenant.customer.verify"),
    },
    {
      href: "/branch/service-requests",
      title: "Service requests",
      desc: "Cheque books, nominee & address tickets",
      icon: Headphones,
      show: permissions.includes("tenant.customer.read"),
    },
    {
      href: "/branch/approvals",
      title: "Approval tracking",
      desc: "Track maker-checker KYC & account status",
      icon: CheckSquare,
      show: true,
    },
  ].filter((a) => a.show);

  if (loading && !data) return <PortalLoadingSkeleton cards={4} rows={5} />;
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
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-surface px-4 py-3">
        <div className="flex items-center gap-3">
          <span className="grid size-10 place-items-center rounded-xl bg-brand/10 text-brand">
            <Building2 className="size-5" />
          </span>
          <div>
            <p className="text-sm font-semibold text-ink">
              {data.branch ? `${data.branch.name} (${data.branch.code})` : "No branch assigned"}
            </p>
            <p className="font-mono text-[11px] text-muted">
              {data.branch ? `IFSC ${data.branch.ifsc} · ${data.branch.city}` : "Contact Bank Admin to map your employee record"}
              {data.employeeNo ? ` · ID ${data.employeeNo}` : ""}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {data.branch ? <StatusBadge status={data.branch.status} /> : null}
          <Button size="sm" variant="secondary" onClick={() => void refresh()} disabled={refreshing}>
            <RefreshCw className={`size-3.5 ${refreshing ? "animate-spin" : ""}`} /> Refresh
          </Button>
        </div>
      </div>

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Branch customers" value={data.stats.branchCustomers} hint={`${data.stats.pendingKyc} pending KYC`} icon={<Users className="size-5" />} />
        <StatCard label="Active accounts" value={data.stats.branchAccounts} hint="Scoped to your branch" icon={<Wallet className="size-5" />} tone="success" />
        <StatCard label="Branch deposits" value={formatINR(data.stats.branchDepositsPaise, true)} icon={<Banknote className="size-5" />} tone="success" />
        <StatCard label="Pending tasks" value={data.stats.pendingApprovals + data.stats.openDisputes} hint={`${data.stats.pendingApprovals} approvals · ${data.stats.openDisputes} disputes`} icon={<CheckSquare className="size-5" />} tone={data.stats.pendingApprovals > 0 ? "warning" : "brand"} />
      </section>

      {quickActions.length > 0 ? (
        <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {quickActions.map((qa) => {
            const Icon = qa.icon;
            return (
              <Link
                key={qa.href}
                href={qa.href}
                className="group flex items-center justify-between gap-3 rounded-2xl border border-line bg-surface p-4 transition-colors hover:border-brand/60 hover:bg-surface2/50"
              >
                <div className="flex items-center gap-3">
                  <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand/10 text-brand">
                    <Icon className="size-5" />
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-ink group-hover:text-brand">{qa.title}</p>
                    <p className="text-xs text-muted">{qa.desc}</p>
                  </div>
                </div>
                <ArrowRight className="size-4 shrink-0 text-muted transition-transform group-hover:translate-x-0.5 group-hover:text-brand" />
              </Link>
            );
          })}
        </section>
      ) : null}

      <div className="grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader
            title="Teller cash drawers"
            subtitle="Open & closed drawers for this branch"
            action={
              permissions.includes("tenant.cash.manage") ? (
                <Link href="/branch/cash" className="text-xs font-semibold text-brand hover:underline">
                  Teller console <ArrowRight className="inline size-3" />
                </Link>
              ) : null
            }
          />
          <CardBody>
            {data.tills.length === 0 ? (
              <PortalEmptyState title="No active cash drawers" description="Cash till records for this branch will appear here." />
            ) : (
              <div className="space-y-2.5">
                {data.tills.map((t) => (
                  <div key={t.id} className="flex items-center justify-between gap-3 rounded-xl border border-line p-3">
                    <div>
                      <p className="text-xs font-semibold text-ink">{t.tellerName}</p>
                      <p className="text-[11px] text-muted">
                        Open {formatINR(t.openingBalancePaise)} · In {formatINR(t.receiptsPaise)} · Out {formatINR(t.paymentsPaise)}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="tabular text-xs font-bold text-ink">{formatINR(t.closingBalancePaise)}</p>
                      <StatusBadge status={t.status} />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardBody>
        </Card>

        <Card>
          <CardHeader
            title="Recent branch journals"
            subtitle="Posted transactions for this branch"
            action={
              <Link href="/branch/operations" className="text-xs font-semibold text-brand hover:underline">
                Operations <ArrowRight className="inline size-3" />
              </Link>
            }
          />
          <CardBody>
            {data.recentJournals.length === 0 ? (
              <PortalEmptyState title="No branch postings yet" description="Counter cash and branch transfers will appear here." />
            ) : (
              <ul className="space-y-2.5">
                {data.recentJournals.map((j) => (
                  <li key={j.id} className="flex items-start justify-between gap-3 border-b border-line/60 pb-2.5 last:border-0 last:pb-0">
                    <div className="min-w-0">
                      <p className="font-mono text-xs font-semibold text-ink">{j.reference}</p>
                      <p className="truncate text-xs text-muted">{j.narration}</p>
                    </div>
                    <div className="shrink-0 text-right">
                      <StatusBadge status={j.status} />
                      <p className="mt-1 text-[11px] text-muted">{formatDateTime(j.postedAt)}</p>
                    </div>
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
