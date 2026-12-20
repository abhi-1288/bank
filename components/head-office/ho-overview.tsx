"use client";

import Link from "next/link";
import { Building2, CheckSquare, Landmark, Users, Wallet } from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { StatCard } from "@/components/ui/stat-card";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/badge";
import { useSandboxData } from "@/components/banking/portal-data-hook";
import { formatINR } from "@/lib/format";
import type {
  ApprovalRequestRecord,
  BankAccount,
  BranchRecord,
  CustomerRecord,
  DepositRecord,
  EmployeeRecord,
  LoanRecord,
} from "@/lib/bank-engine/types";

interface Payload {
  branches: BranchRecord[];
  employees: EmployeeRecord[];
  customers: CustomerRecord[];
  accounts: BankAccount[];
  deposits: DepositRecord[];
  loans: LoanRecord[];
  approvals: ApprovalRequestRecord[];
}

export function HeadOfficeOverview() {
  const { data, loading } = useSandboxData<Payload>();

  if (loading || !data) {
    return (
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="panel h-24 animate-pulse bg-surface2/60" />
        ))}
      </div>
    );
  }

  const totalDeposits =
    data.accounts.reduce((s, a) => s + a.ledgerBalancePaise, 0) +
    data.deposits.reduce((s, d) => s + d.principalOrInstallmentPaise, 0);
  const totalLoans = data.loans.reduce((s, l) => s + l.outstandingPaise, 0);
  const pendingApprovals = data.approvals.filter((a) => a.status === "PENDING");

  const branchPerf = data.branches.map((b) => ({
    name: b.branchCode,
    deposits: Math.round(
      data.accounts
        .filter((a) => a.homeBranchId === b.id)
        .reduce((s, a) => s + a.ledgerBalancePaise, 0) / 10000000,
    ), // in ₹ Lakhs
    vault: Math.round(b.vaultBalancePaise / 10000000),
  }));

  const liquidityTrend = [
    {
      month: "Current",
      deposits: Math.round(totalDeposits / 10000000),
      loans: Math.round(totalLoans / 10000000),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Total Deposits"
          value={formatINR(totalDeposits, true)}
          tone="success"
          hint={`${data.accounts.length} accounts · ${data.deposits.length} FD/RD`}
          icon={<Wallet className="size-4" />}
        />
        <StatCard
          label="Loan Portfolio"
          value={formatINR(totalLoans, true)}
          hint={`${data.loans.length} active facilities`}
          icon={<Landmark className="size-4" />}
        />
        <StatCard
          label="Branches & Staff"
          value={`${data.branches.length} / ${data.employees.length}`}
          hint={`${data.customers.length} customers onboarded`}
          icon={<Building2 className="size-4" />}
        />
        <StatCard
          label="Pending Approvals"
          value={pendingApprovals.length}
          tone="warning"
          hint="Maker-checker queue"
          icon={<CheckSquare className="size-4" />}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Deposits vs. loans snapshot" subtitle="₹ Lakhs · live ledger totals (zero dummy data)" />
          <CardBody className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={liquidityTrend}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--line)" />
                <XAxis dataKey="month" tick={{ fontSize: 11, fill: "var(--muted)" }} />
                <YAxis tick={{ fontSize: 11, fill: "var(--muted)" }} />
                <Tooltip contentStyle={{ background: "var(--surface)", borderColor: "var(--line)", fontSize: 12 }} />
                <Area type="monotone" dataKey="deposits" stroke="#0f3d6e" fill="#0f3d6e" fillOpacity={0.14} name="Deposits (₹L)" />
                <Area type="monotone" dataKey="loans" stroke="#059669" fill="#059669" fillOpacity={0.14} name="Loans (₹L)" />
              </AreaChart>
            </ResponsiveContainer>
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Branch balance & vault" subtitle="₹ Lakhs by branch code" />
          <CardBody className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={branchPerf}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--line)" />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: "var(--muted)" }} />
                <YAxis tick={{ fontSize: 11, fill: "var(--muted)" }} />
                <Tooltip contentStyle={{ background: "var(--surface)", borderColor: "var(--line)", fontSize: 12 }} />
                <Bar dataKey="deposits" fill="#0f3d6e" radius={[6, 6, 0, 0]} name="Deposits (₹L)" />
                <Bar dataKey="vault" fill="#059669" radius={[6, 6, 0, 0]} name="Vault Cash (₹L)" />
              </BarChart>
            </ResponsiveContainer>
          </CardBody>
        </Card>
      </div>

      <Card>
        <CardHeader
          title="Priority approvals awaiting Head Office"
          subtitle="Strict separation of maker and checker enforced server-side"
          action={
            <Link href="/head-office/approvals">
              <Button variant="secondary" size="sm">Open queue</Button>
            </Link>
          }
        />
        <div className="scroll-thin overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-line text-xs text-muted">
                <th className="px-5 py-3 font-medium">Request</th>
                <th className="px-5 py-3 font-medium">Action</th>
                <th className="px-5 py-3 font-medium">Maker</th>
                <th className="px-5 py-3 font-medium text-right">SLA</th>
                <th className="px-5 py-3 font-medium">Status</th>
              </tr>
            </thead>
            <tbody>
              {pendingApprovals.slice(0, 5).map((a) => (
                <tr key={a.id} className="border-b border-line/70 last:border-0">
                  <td className="px-5 py-3 font-medium text-ink">{a.title}</td>
                  <td className="px-5 py-3 font-mono text-xs text-muted">{a.actionType}</td>
                  <td className="px-5 py-3 text-xs text-ink">{a.makerName}</td>
                  <td className="px-5 py-3 text-right tabular text-xs text-muted">{a.slaHours}h</td>
                  <td className="px-5 py-3"><StatusBadge status={a.status} /></td>
                </tr>
              ))}
              {pendingApprovals.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-8 text-center text-sm text-muted">
                    No pending approvals in the queue.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </Card>

      <div className="flex flex-wrap gap-2">
        <Link href="/head-office/branches"><Button variant="secondary" size="sm"><Building2 className="size-3.5" aria-hidden /> Branches &amp; IFSC</Button></Link>
        <Link href="/head-office/employees"><Button variant="secondary" size="sm"><Users className="size-3.5" aria-hidden /> Employees</Button></Link>
        <Link href="/head-office/ledger"><Button variant="secondary" size="sm"><Landmark className="size-3.5" aria-hidden /> General Ledger</Button></Link>
        <Link href="/head-office/reports"><Button variant="secondary" size="sm">Reports &amp; Exports</Button></Link>
        <Link href="/head-office/compliance"><Button variant="secondary" size="sm">Compliance &amp; Risk</Button></Link>
      </div>
    </div>
  );
}
