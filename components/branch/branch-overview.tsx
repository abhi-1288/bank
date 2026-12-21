"use client";

import Link from "next/link";
import AccountBalanceWalletRounded from "@mui/icons-material/AccountBalanceWalletRounded";
import FactCheckRounded from "@mui/icons-material/FactCheckRounded";
import GroupRounded from "@mui/icons-material/GroupRounded";
import PaymentsRounded from "@mui/icons-material/PaymentsRounded";
import PersonAddRounded from "@mui/icons-material/PersonAddRounded";
import SecurityRounded from "@mui/icons-material/SecurityRounded";
import ArrowForwardRounded from "@mui/icons-material/ArrowForwardRounded";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { StatCard } from "@/components/ui/stat-card";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/badge";
import { useSandboxData } from "@/components/banking/portal-data-hook";
import { formatDateTime, formatINR } from "@/lib/format";
import type {
  ApprovalRequestRecord,
  BankAccount,
  BranchRecord,
  CashTillRecord,
  CustomerRecord,
  DisputeRecord,
} from "@/lib/bank-engine/types";

interface BranchSnapshot {
  branchScopeId: string | null;
  branches: BranchRecord[];
  customers: CustomerRecord[];
  accounts: BankAccount[];
  cashTills: CashTillRecord[];
  approvals: ApprovalRequestRecord[];
  disputes: DisputeRecord[];
}

export function BranchOverview() {
  const { data, loading, mutate } = useSandboxData<BranchSnapshot>();
  if (loading || !data) return <div className="panel h-64 animate-pulse bg-surface2/60" />;

  const branch = data.branches.find((b) => b.id === data.branchScopeId) ?? data.branches[0];
  const pendingApprovals = data.approvals.filter((a) => a.status === "PENDING");
  const openDisputes = data.disputes.filter((d) => d.status !== "RESOLVED");
  const till = data.cashTills[0];
  const totalBranchDeposits = data.accounts.reduce((s, a) => s + a.ledgerBalancePaise, 0);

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
                mutate(
                  "branch.toggleDay",
                  { branchId: branch.id },
                  `Branch day ${branch.dayStatus === "OPEN" ? "closed" : "opened"}`,
                )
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
          value={formatINR(totalBranchDeposits, true)}
          tone="success"
          hint={`${data.accounts.length} accounts`}
          icon={<AccountBalanceWalletRounded />}
        />
        <StatCard
          label="Vault Cash"
          value={formatINR(branch?.vaultBalancePaise ?? 0, true)}
          hint={till ? `Till closing: ${formatINR(till.closingBalancePaise)}` : "No active till"}
          icon={<PaymentsRounded />}
        />
        <StatCard
          label="Pending Queue"
          value={pendingApprovals.length}
          tone={pendingApprovals.length > 0 ? "warning" : "brand"}
          hint={`${openDisputes.length} open disputes`}
          icon={<FactCheckRounded />}
        />
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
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
                desc: `${pendingApprovals.length} awaiting review`,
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
              </Link>
            ))}
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Recent branch approvals" subtitle="Maker-checker isolated to your branch" />
          <div className="divide-y divide-line">
            {data.approvals.slice(0, 5).map((req) => (
              <div key={req.id} className="flex items-center justify-between gap-3 px-5 py-3.5 hover:bg-surface2/40">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-ink">{req.title}</p>
                  <p className="text-xs text-muted">
                    {req.makerName} · {formatDateTime(req.createdAt)}
                  </p>
                </div>
                <StatusBadge status={req.status} />
              </div>
            ))}
            {data.approvals.length === 0 ? (
              <p className="px-5 py-8 text-center text-sm text-muted">No branch approval requests yet.</p>
            ) : null}
          </div>
        </Card>
      </div>
    </div>
  );
}
