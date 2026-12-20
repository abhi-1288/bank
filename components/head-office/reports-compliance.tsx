"use client";

import { useState } from "react";
import { Download, Printer } from "lucide-react";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/input";
import { StatusBadge } from "@/components/ui/badge";
import { downloadCsv, useSandboxData } from "@/components/banking/portal-data-hook";
import { formatDateTime, formatINR } from "@/lib/format";
import type {
  AuditRecord,
  BankAccount,
  BranchRecord,
  CircularRecord,
  CustomerRecord,
  FraudAlertRecord,
  JournalEntry,
  LoanRecord,
} from "@/lib/bank-engine/types";

interface Payload {
  branches: BranchRecord[];
  customers: CustomerRecord[];
  accounts: BankAccount[];
  loans: LoanRecord[];
  journals: JournalEntry[];
  circulars: CircularRecord[];
  fraudAlerts: FraudAlertRecord[];
  auditLogs: AuditRecord[];
}

export function ReportsConsole() {
  const { data, loading } = useSandboxData<Payload>();
  const [branchFilter, setBranchFilter] = useState("ALL");

  if (loading || !data) return <div className="panel h-64 animate-pulse bg-surface2/60" />;

  const accounts = data.accounts.filter((a) => branchFilter === "ALL" || a.homeBranchId === branchFilter);
  const journals = data.journals.filter((j) => branchFilter === "ALL" || j.branchId === branchFilter);

  const exportAccounts = () =>
    downloadCsv(
      "bank-accounts-report.csv",
      ["Account No", "IFSC", "Product", "Status", "Freeze", "Ledger Balance INR"],
      accounts.map((a) => [a.accountNumber, a.ifsc, a.productName, a.status, a.freezeMode, (a.ledgerBalancePaise / 100).toFixed(2)]),
    );

  const exportAudit = () =>
    downloadCsv(
      "audit-logs-report.csv",
      ["Timestamp", "Action", "Resource Type", "Resource ID", "Actor", "Outcome", "Reason"],
      data.auditLogs.map((l) => [l.timestamp, l.action, l.resourceType, l.resourceId, l.actorName, l.outcome, l.reason]),
    );

  return (
    <div className="space-y-6">
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <Select value={branchFilter} onChange={(e) => setBranchFilter(e.target.value)} className="h-9 w-56">
          <option value="ALL">All branches</option>
          {data.branches.map((b) => (
            <option key={b.id} value={b.id}>{b.name} ({b.branchCode})</option>
          ))}
        </Select>
        <div className="flex gap-2">
          <Button size="sm" variant="secondary" onClick={exportAccounts}>
            <Download className="size-3.5" aria-hidden /> Accounts CSV
          </Button>
          <Button size="sm" variant="secondary" onClick={exportAudit}>
            <Download className="size-3.5" aria-hidden /> Audit CSV
          </Button>
          <Button size="sm" onClick={() => window.print()}>
            <Printer className="size-3.5" aria-hidden /> Print / PDF
          </Button>
        </div>
      </div>

      <Card>
        <CardHeader title="Account & deposit summary report" subtitle="Tenant-isolated regulatory and operational extract" />
        <div className="scroll-thin overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-line text-xs text-muted">
                <th className="px-5 py-3 font-medium">Account No</th>
                <th className="px-5 py-3 font-medium">IFSC</th>
                <th className="px-5 py-3 font-medium">Product</th>
                <th className="px-5 py-3 font-medium text-right">Ledger Balance</th>
                <th className="px-5 py-3 font-medium text-right">Lien / Hold</th>
                <th className="px-5 py-3 font-medium">Status</th>
              </tr>
            </thead>
            <tbody>
              {accounts.map((a) => (
                <tr key={a.id} className="border-b border-line/70 last:border-0">
                  <td className="px-5 py-3 font-mono text-xs font-semibold text-ink">{a.accountNumber}</td>
                  <td className="px-5 py-3 font-mono text-xs text-muted">{a.ifsc}</td>
                  <td className="px-5 py-3 text-xs text-ink">{a.productName}</td>
                  <td className="px-5 py-3 text-right tabular font-mono text-xs text-ink">{formatINR(a.ledgerBalancePaise)}</td>
                  <td className="px-5 py-3 text-right tabular font-mono text-xs text-muted">{formatINR(a.holdBalancePaise + a.lienBalancePaise)}</td>
                  <td className="px-5 py-3"><StatusBadge status={a.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Card>
        <CardHeader title="Transaction & journal summary" subtitle={`${journals.length} entries in selected branch scope`} />
        <CardBody className="grid gap-4 sm:grid-cols-3">
          <div>
            <p className="text-xs text-muted">Customers</p>
            <p className="tabular mt-1 text-xl font-semibold text-ink">{data.customers.length}</p>
          </div>
          <div>
            <p className="text-xs text-muted">Loan facilities</p>
            <p className="tabular mt-1 text-xl font-semibold text-ink">{data.loans.length}</p>
          </div>
          <div>
            <p className="text-xs text-muted">Journal entries</p>
            <p className="tabular mt-1 text-xl font-semibold text-ink">{journals.length}</p>
          </div>
        </CardBody>
      </Card>
    </div>
  );
}

export function ComplianceConsole() {
  const { data, loading, mutate } = useSandboxData<Payload>();
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("COMPLIANCE");

  if (loading || !data) return <div className="panel h-64 animate-pulse bg-surface2/60" />;

  async function publish(e: React.FormEvent) {
    e.preventDefault();
    const res = await mutate("ho.publishCircular", { title, category }, "Circular published");
    if (res.ok) setTitle("");
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader title="AML & fraud alerts" subtitle="Rule-based sandbox risk signals requiring human officer review" />
        <div className="divide-y divide-line">
          {data.fraudAlerts.map((f) => (
            <div key={f.id} className="flex flex-wrap items-center justify-between gap-4 px-5 py-4">
              <div>
                <div className="flex items-center gap-2 text-xs text-muted">
                  <span className="font-mono font-semibold text-ink">{f.rule}</span>
                  <span aria-hidden>·</span>
                  <StatusBadge status={f.severity} />
                  <span aria-hidden>·</span>
                  <StatusBadge status={f.status} />
                </div>
                <p className="mt-1 text-sm text-ink">{f.summary}</p>
              </div>
              {f.status === "OPEN" ? (
                <div className="flex gap-2">
                  <Button size="sm" variant="secondary" onClick={() => mutate("ho.reviewAlert", { id: f.id, status: "REVIEWED" }, "Alert marked reviewed")}>
                    Mark reviewed
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => mutate("ho.reviewAlert", { id: f.id, status: "DISMISSED" }, "Alert dismissed")}>
                    Dismiss
                  </Button>
                </div>
              ) : null}
            </div>
          ))}
        </div>
      </Card>

      <Card>
        <CardHeader title="Internal circulars" subtitle="Policy updates broadcast to branches" />
        <CardBody className="space-y-4">
          <form onSubmit={publish} className="flex flex-wrap items-end gap-3">
            <Field label="Circular title" htmlFor="cirTitle" className="min-w-[260px] flex-1">
              <Input id="cirTitle" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Updated cash holding limit notice" required />
            </Field>
            <Field label="Category" htmlFor="cirCat">
              <Select id="cirCat" value={category} onChange={(e) => setCategory(e.target.value)}>
                <option value="COMPLIANCE">Compliance</option>
                <option value="OPERATIONS">Operations</option>
                <option value="IT_SECURITY">IT Security</option>
                <option value="TREASURY">Treasury</option>
              </Select>
            </Field>
            <Button type="submit" size="md">Publish</Button>
          </form>
          <div className="divide-y divide-line border-t border-line pt-2">
            {data.circulars.map((c) => (
              <div key={c.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
                <div>
                  <span className="font-mono text-xs text-brand">{c.code}</span>
                  <span className="ml-2 text-ink">{c.title}</span>
                </div>
                <span className="text-xs text-muted">{c.category} · {formatDateTime(c.publishedAt)}</span>
              </div>
            ))}
          </div>
        </CardBody>
      </Card>

      <Card>
        <CardHeader title="Audit logs" subtitle="Tamper-evident record of privileged and financial actions" />
        <div className="scroll-thin overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-line text-xs text-muted">
                <th className="px-5 py-3 font-medium">Action</th>
                <th className="px-5 py-3 font-medium">Resource</th>
                <th className="px-5 py-3 font-medium">Actor</th>
                <th className="px-5 py-3 font-medium">Reason</th>
                <th className="px-5 py-3 font-medium">Outcome</th>
                <th className="px-5 py-3 font-medium">Time</th>
              </tr>
            </thead>
            <tbody>
              {data.auditLogs.map((a) => (
                <tr key={a.id} className="border-b border-line/70 last:border-0">
                  <td className="px-5 py-3 font-mono text-xs text-ink">{a.action}</td>
                  <td className="px-5 py-3 font-mono text-xs text-muted">{a.resourceId}</td>
                  <td className="px-5 py-3 text-xs text-ink">{a.actorName}</td>
                  <td className="px-5 py-3 text-xs text-muted">{a.reason || "—"}</td>
                  <td className="px-5 py-3"><StatusBadge status={a.outcome} /></td>
                  <td className="px-5 py-3 tabular text-xs text-muted">{formatDateTime(a.timestamp)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
