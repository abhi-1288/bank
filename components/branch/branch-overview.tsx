"use client";

import Link from "next/link";
import { ArrowRight, Banknote, Building2, CheckSquare, RefreshCw, Users, Wallet } from "lucide-react";
import { usePortalData } from "@/components/banking/portal-data-hook";
import { PortalEmptyState, PortalErrorState, PortalLoadingSkeleton } from "@/components/ui/portal-data-state";
import { StatCard } from "@/components/ui/stat-card";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/badge";
<<<<<<< HEAD
import { useBranchData } from "@/components/banking/use-branch-data";
import { formatDateTime, formatINR } from "@/lib/format";
import type {
  ApprovalRequestRecord,
  BankAccount,
  BranchRecord,
  CustomerRecord,
  DisputeRecord,
} from "@/lib/bank-engine/types";

interface BranchSnapshot {
  branchScopeId: string | null;
  branches: BranchRecord[];
  customers: CustomerRecord[];
  accounts: BankAccount[];
  approvals: ApprovalRequestRecord[];
  disputes: DisputeRecord[];
}

export function BranchOverview() {
  const { data, loading, error, refresh } = useBranchData();
  if (loading || !data) return <div className="panel h-64 animate-pulse bg-surface2/60" />;

  const branch = data.branches.find((b) => b.id === data.branchScopeId) ?? data.branches[0];
  const pendingApprovals = data.approvals.filter((a) => a.status === "PENDING");
  const openDisputes = data.disputes.filter((d) => d.status !== "RESOLVED");

  return (
    <div className="space-y-6">
      {branch ? (
        <section className="hero-banking relative overflow-hidden rounded-3xl p-6 text-white shadow-lg sm:p-7">
          <div className="relative z-10 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2 text-xs text-teal-200">
                <span className="font-mono font-bold">{branch.ifsc}</span>
                <span aria-hidden>·</span>
                <span className="font-mono">MICR {branch.micr}</span>
                <span aria-hidden>·</span>
                <span className="rounded-md bg-white/15 px-2 py-0.5 text-[10px] font-bold uppercase text-white">
                  DAY {branch.dayStatus}
                </span>
              </div>
              <h2 className="text-2xl font-bold tracking-tight">{branch.name}</h2>
              <p className="text-xs text-white/75">
                {branch.address}, {branch.city}, {branch.state} {branch.pinCode} · Manager: {branch.managerName}
              </p>
            </div>
            <Button
              variant={branch.dayStatus === "OPEN" ? "secondary" : "primary"}
              className={branch.dayStatus === "OPEN" ? "!bg-white/15 !text-white !border-white/25 hover:!bg-white/25" : "!bg-teal-500 !from-teal-500 !to-emerald-500"}
              onClick={() =>
                refresh()
              }
            >
              {branch.dayStatus === "OPEN" ? "Close Branch Day" : "Open Branch Day"}
            </Button>
          </div>
        </section>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Branch Customers" value={data.customers.length} hint="Scoped to assigned branch" icon={<GroupRounded />} />
        <StatCard
          label="Deposit Balances"
          value={formatINR(data.accounts.reduce((s, a) => s + a.ledgerBalancePaise, 0), true)}
          tone="success"
          hint={`${data.accounts.length} accounts`}
          icon={<AccountBalanceWalletRounded />}
        />
        <StatCard
          label="Vault Cash"
          value={formatINR(data.cashTills[0]?.closingBalancePaise ?? 0, true)}
          hint={data.cashTills[0] ? `Till closing: ${formatINR(data.cashTills[0].closingBalancePaise)}` : "No active till"}
          icon={<PaymentsRounded />}
        />
        <StatCard
          label="Pending Queue"
          value={data.approvals.length}
          tone={data.approvals.length > 0 ? "warning" : "brand"}
          hint={data.disputes.length > 0 ? `${data.disputes.length} open disputes` : "No open disputes"}
          icon={<FactCheckRounded />}
        />
=======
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

export function BranchOverview() {
  const { data, loading, refreshing, error, refresh } = usePortalData<BranchOverviewPayload>("/api/v1/branch/overview");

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
>>>>>>> 4fc2fb3e3a9c979f2c2d9540a0f9fb697698b9a6
      </div>

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Branch customers" value={data.stats.branchCustomers} hint={`${data.stats.pendingKyc} pending KYC`} icon={<Users className="size-5" />} />
        <StatCard label="Active accounts" value={data.stats.branchAccounts} hint="Scoped to your branch" icon={<Wallet className="size-5" />} tone="success" />
        <StatCard label="Branch deposits" value={formatINR(data.stats.branchDepositsPaise, true)} icon={<Banknote className="size-5" />} tone="success" />
        <StatCard label="Pending tasks" value={data.stats.pendingApprovals + data.stats.openDisputes} hint={`${data.stats.pendingApprovals} approvals · ${data.stats.openDisputes} disputes`} icon={<CheckSquare className="size-5" />} tone={data.stats.pendingApprovals > 0 ? "warning" : "brand"} />
      </section>

      <div className="grid gap-6 xl:grid-cols-2">
        <Card>
<<<<<<< HEAD
          <CardHeader title="Quick branch desk actions" subtitle="Every financial entry posts to the double-entry ledger" />
          <CardBody className="grid gap-3 sm:grid-cols-2">
            {[
              {
                href: "/branch/customers",
                title: "Customer 360 & Onboarding",
                desc: "Search IFSC/account, KYC & onboarding",
                Icon: PersonAddRounded,
                color: "bg-[#134e9b]/10 text-[#134e9b] dark:bg-blue-500/15 dark:text-blue-300",
              },
              {
                href: "/branch/cash",
                title: "Teller Cash Desk",
                desc: "Deposits, withdrawals & denominations",
                Icon: PaymentsRounded,
                color: "bg-emerald-500/10 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300",
              },
              {
                href: "/branch/operations",
                title: "Account Controls",
                desc: "Freeze, lien, cheques & disputes",
                Icon: SecurityRounded,
                color: "bg-amber-500/10 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300",
              },
              {
                href: "/branch/operations",
                title: "Checker Queue",
                desc: `${data.approvals.length} awaiting review`,
                Icon: FactCheckRounded,
                color: "bg-teal-500/10 text-teal-700 dark:bg-teal-500/15 dark:text-teal-300",
              },
            ].map(({ href, title, desc, Icon, color }) => (
              <Link
                key={title}
                href={href}
                className="group flex items-start gap-3 rounded-2xl border border-line bg-surface2/35 p-4 transition-all hover:border-brand/40 hover:bg-surface2/70"
              >
                <span className={`grid size-10 shrink-0 place-items-center rounded-xl ${color}`}>
                  <Icon sx={{ fontSize: 20 }} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="flex items-center justify-between text-sm font-bold text-ink">
                    <span>{title}</span>
                    <ArrowForwardRounded sx={{ fontSize: 15, opacity: 0.5 }} />
                  </p>
                  <p className="mt-0.5 text-xs text-muted">{desc}</p>
                </div>
=======
          <CardHeader
            title="Teller cash drawers"
            subtitle="Open & closed drawers for this branch"
            action={
              <Link href="/branch/cash" className="text-xs font-semibold text-brand hover:underline">
                Teller console <ArrowRight className="inline size-3" />
>>>>>>> 4fc2fb3e3a9c979f2c2d9540a0f9fb697698b9a6
              </Link>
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