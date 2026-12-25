"use client";

import { useState, type FormEvent } from "react";
import { Banknote, Calculator } from "lucide-react";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/input";
import { StatCard } from "@/components/ui/stat-card";
import { StatusBadge } from "@/components/ui/badge";
import { formatDateTime, formatINR } from "@/lib/format";
import { useBranchCashData } from "@/components/banking/use-branch-data";
import type { BankAccount, BranchRecord, CashTillRecord, JournalEntry } from "@/lib/bank-engine/types";

interface CashSnapshot {
  branchScopeId: string | null;
  branches: BranchRecord[];
  accounts: BankAccount[];
  cashTills: CashTillRecord[];
  journals: JournalEntry[];
}

const DENOMS = [500, 200, 100, 50, 20, 10] as const;

export function BranchCashConsole() {
  const { data, loading, refresh } = useBranchCashData();

  // Mutate function for cash operations (branch-cash-console mutations)
  const mutate = async (action: string, variables: any, metadata?: string) => {
    // TODO: implement proper API mutation when endpoints are ready
    // For now, refresh data and return success
    void refresh();
    return { ok: true };
  };

  const [accountNumber, setAccountNumber] = useState("");
  const [kind, setKind] = useState<"DEPOSIT" | "WITHDRAWAL">("DEPOSIT");
  const [amount, setAmount] = useState("5000");
  const [counts, setCounts] = useState<Record<string, number>>({});

  if (loading || !data) return <div className="panel h-64 animate-pulse bg-surface2/60" />;

  const branch = data.branches.find((b) => b.id === data.branchScopeId) ?? data.branches[0];
  const till = data.cashTills[0];
  const activeAccount = accountNumber || data.accounts[0]?.accountNumber || "";

  const effectiveCounts: Record<string, number> = {};
  for (const d of DENOMS) {
    effectiveCounts[String(d)] = counts[String(d)] ?? till?.denominations?.[String(d)] ?? 0;
  }
  const physicalTotalPaise = DENOMS.reduce((sum, d) => sum + d * (effectiveCounts[String(d)] ?? 0) * 100, 0);
  const variancePaise = physicalTotalPaise - (till?.closingBalancePaise ?? 0);

  async function handleCashTx(e: FormEvent) {
    e.preventDefault();
    const res = await mutate(
      "branch.cashTransaction",
      {
        accountNumber: activeAccount,
        kind,
        amount,
        idempotencyKey: `cash-${Date.now()}`,
      },
      `Cash ${kind.toLowerCase()} posted to ledger`,
    );
    if (res.ok) setAmount("5000");
  }

  async function handleReconcile() {
    if (!till) return;
    await mutate(
      "branch.updateDenominations",
      { tillId: till.id, denominations: effectiveCounts },
      "Denomination count reconciled",
    );
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Branch Day"
          value={branch?.dayStatus ?? "UNKNOWN"}
          tone={branch?.dayStatus === "OPEN" ? "success" : "warning"}
          hint={branch ? `${branch.ifsc}` : "—"}
        />
        <StatCard
          label="Vault Balance"
          value={formatINR(branch?.vaultBalancePaise ?? 0, true)}
          hint="Main branch vault"
        />
        <StatCard
          label="Till Expected Closing"
          value={formatINR(till?.closingBalancePaise ?? 0)}
          hint={`Opening: ${formatINR(till?.openingBalancePaise ?? 0)}`}
        />
        <StatCard
          label="Shortage / Excess"
          value={formatINR(variancePaise)}
          tone={variancePaise === 0 ? "success" : "warning"}
          hint={variancePaise === 0 ? "Balanced" : variancePaise > 0 ? "Excess cash" : "Cash shortage"}
        />
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader
            title="Teller cash deposit / withdrawal"
            subtitle="Posts directly to Cash GL (1001) and Customer Deposits GL (2001)"
          />
          <CardBody className="space-y-4">
            <form onSubmit={handleCashTx} className="space-y-4">
              <Field label="Customer Account Number">
                <Select value={activeAccount} onChange={(e) => setAccountNumber(e.target.value)}>
                  {data.accounts.map((a) => (
                    <option key={a.id} value={a.accountNumber}>
                      {a.accountNumber} — {a.productName} ({formatINR(a.ledgerBalancePaise)})
                    </option>
                  ))}
                </Select>
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Transaction Type">
                  <Select value={kind} onChange={(e) => setKind(e.target.value as "DEPOSIT" | "WITHDRAWAL")}>
                    <option value="DEPOSIT">Cash Deposit (Credit Account)</option>
                    <option value="WITHDRAWAL">Cash Withdrawal (Debit Account)</option>
                  </Select>
                </Field>
                <Field label="Amount (INR)">
                  <Input
                    required
                    type="number"
                    min="1"
                    step="0.01"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    className="font-mono tabular"
                  />
                </Field>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button type="submit" disabled={branch?.dayStatus === "CLOSED"}>
                  <Banknote className="size-4" />
                  Post Cash {kind === "DEPOSIT" ? "Deposit" : "Withdrawal"}
                </Button>
                {branch ? (
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => mutate("branch.toggleDay", { branchId: branch.id }, `Branch day toggled`)}
                  >
                    {branch.dayStatus === "OPEN" ? "Close Day" : "Open Day"}
                  </Button>
                ) : null}
              </div>
            </form>
          </CardBody>
        </Card>

        <Card>
          <CardHeader
            title="Denomination counter & reconciliation"
            subtitle={till ? `Active till: ${till.tellerName}` : "No till assigned"}
            action={till ? <StatusBadge status={till.status} /> : null}
          />
          <CardBody className="space-y-4">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {DENOMS.map((d) => {
                const count = effectiveCounts[String(d)] ?? 0;
                return (
                  <div key={d} className="rounded-lg border border-line bg-surface2/40 p-3">
                    <p className="font-mono text-xs font-semibold text-ink">₹{d} notes</p>
                    <Input
                      type="number"
                      min="0"
                      value={count}
                      onChange={(e) => setCounts((c) => ({ ...c, [String(d)]: Math.max(0, Number(e.target.value) || 0) }))}
                      className="mt-1.5 h-9 font-mono text-sm tabular"
                    />
                    <p className="mt-1 font-mono text-[11px] text-muted tabular">{formatINR(d * count * 100)}</p>
                  </div>
                );
              })}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3">
              <div>
                <p className="text-xs text-muted">Counted Physical Total</p>
                <p className="font-mono text-lg font-bold text-ink tabular">{formatINR(physicalTotalPaise)}</p>
              </div>
              <Button onClick={handleReconcile} disabled={!till}>
                <Calculator className="size-4" />
                Reconcile Till
              </Button>
            </div>
          </CardBody>
        </Card>
      </div>

      <Card>
        <CardHeader title="Recent branch journal entries" subtitle="Double-entry records scoped to this branch" />
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-line text-[11px] font-semibold uppercase tracking-wide text-muted">
              <tr>
                <th className="px-5 py-3">Reference</th>
                <th className="px-4 py-3">Narration</th>
                <th className="px-4 py-3">Channel</th>
                <th className="px-4 py-3 text-right">Amount</th>
                <th className="px-4 py-3">Posted At</th>
                <th className="px-5 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {data.journals.slice(0, 12).map((j) => {
                const total = j.lines.reduce((s, l) => s + l.debitPaise, 0);
                return (
                  <tr key={j.id} className="hover:bg-surface2/40">
                    <td className="px-5 py-3 font-mono text-xs font-semibold text-brand">{j.reference}</td>
                    <td className="px-4 py-3 text-xs text-ink">{j.narration}</td>
                    <td className="px-4 py-3 font-mono text-xs text-muted">{j.channel}</td>
                    <td className="px-4 py-3 text-right font-mono text-xs font-semibold text-ink tabular">{formatINR(total)}</td>
                    <td className="px-4 py-3 text-xs text-muted">{formatDateTime(j.postedAt)}</td>
                    <td className="px-5 py-3"><StatusBadge status={j.status} /></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
