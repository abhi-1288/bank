"use client";

import Link from "next/link";
import { Banknote, CheckSquare, UserPlus, Users, Wallet, ShieldAlert } from "lucide-react";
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
        <Card>
          <CardBody className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
                <span className="font-mono font-semibold text-brand">{branch.ifsc}</span>
                <span aria-hidden>·</span>
                <span className="font-mono">MICR {branch.micr}</span>
                <span aria-hidden>·</span>
                <StatusBadge status={branch.dayStatus} />
              </div>
              <p className="text-lg font-bold text-ink">{branch.name}</p>
              <p className="text-xs text-muted">
                {branch.address}, {branch.city}, {branch.state} {branch.pinCode} · Manager: {branch.managerName}
              </p>
            </div>
            <Button
              variant={branch.dayStatus === "OPEN" ? "secondary" : "primary"}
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
          </CardBody>
        </Card>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Branch Customers" value={data.customers.length} hint="Scoped to assigned branch" icon={<Users className="size-4" />} />
        <StatCard
          label="Deposit Balances"
          value={formatINR(totalBranchDeposits, true)}
          tone="success"
          hint={`${data.accounts.length} accounts`}
          icon={<Wallet className="size-4" />}
        />
        <StatCard
          label="Vault Cash"
          value={formatINR(branch?.vaultBalancePaise ?? 0, true)}
          hint={till ? `Till closing: ${formatINR(till.closingBalancePaise)}` : "No active till"}
          icon={<Banknote className="size-4" />}
        />
        <StatCard
          label="Pending Queue"
          value={pendingApprovals.length}
          tone={pendingApprovals.length > 0 ? "warning" : "brand"}
          hint={`${openDisputes.length} open disputes`}
          icon={<CheckSquare className="size-4" />}
        />
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader title="Quick branch desk actions" subtitle="Every financial entry posts to the double-entry ledger" />
          <CardBody className="grid gap-3 sm:grid-cols-2">
            <Link
              href="/branch/customers"
              className="flex items-start gap-3 rounded-xl border border-line bg-surface2/40 p-4 transition-colors hover:bg-surface2"
            >
              <UserPlus className="mt-0.5 size-4 shrink-0 text-brand" />
              <div>
                <p className="text-sm font-semibold text-ink">Onboard Customer</p>
                <p className="text-xs text-muted">KYC capture & account request</p>
              </div>
            </Link>
            <Link
              href="/branch/cash"
              className="flex items-start gap-3 rounded-xl border border-line bg-surface2/40 p-4 transition-colors hover:bg-surface2"
            >
              <Banknote className="mt-0.5 size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
              <div>
                <p className="text-sm font-semibold text-ink">Teller Cash Desk</p>
                <p className="text-xs text-muted">Deposits, withdrawals & denominations</p>
              </div>
            </Link>
            <Link
              href="/branch/operations"
              className="flex items-start gap-3 rounded-xl border border-line bg-surface2/40 p-4 transition-colors hover:bg-surface2"
            >
              <ShieldAlert className="mt-0.5 size-4 shrink-0 text-amber-600 dark:text-amber-400" />
              <div>
                <p className="text-sm font-semibold text-ink">Account Controls</p>
                <p className="text-xs text-muted">Freeze, lien, cheques & disputes</p>
              </div>
            </Link>
            <Link
              href="/branch/operations"
              className="flex items-start gap-3 rounded-xl border border-line bg-surface2/40 p-4 transition-colors hover:bg-surface2"
            >
              <CheckSquare className="mt-0.5 size-4 shrink-0 text-brand" />
              <div>
                <p className="text-sm font-semibold text-ink">Checker Queue</p>
                <p className="text-xs text-muted">{pendingApprovals.length} awaiting review</p>
              </div>
            </Link>
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Recent branch approvals" subtitle="Maker-checker isolated to your branch" />
          <div className="divide-y divide-line">
            {data.approvals.slice(0, 5).map((req) => (
              <div key={req.id} className="flex items-center justify-between gap-3 px-5 py-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-ink">{req.title}</p>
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
