"use client";

import { RotateCcw } from "lucide-react";
import { Card, CardHeader } from "@/components/ui/card";
import { StatCard } from "@/components/ui/stat-card";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/badge";
import { useSandboxData } from "@/components/banking/portal-data-hook";
import { formatDateTime, formatINR } from "@/lib/format";
import type { JournalEntry, LedgerAccount } from "@/lib/bank-engine/types";

export function LedgerConsole() {
  const { data, loading, mutate } = useSandboxData<{
    ledgerAccounts: LedgerAccount[];
    journals: JournalEntry[];
  }>();

  if (loading || !data) return <div className="panel h-64 animate-pulse bg-surface2/60" />;

  const assets = data.ledgerAccounts
    .filter((g) => g.type === "ASSET" || g.type === "EXPENSE")
    .reduce((s, g) => s + g.balancePaise, 0);
  const liabilities = data.ledgerAccounts
    .filter((g) => g.type === "LIABILITY" || g.type === "EQUITY" || g.type === "INCOME")
    .reduce((s, g) => s + g.balancePaise, 0);

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Debit-Normal Total (Assets + Exp)" value={formatINR(assets)} hint="Integer paise GL" />
        <StatCard label="Credit-Normal Total (Liab + Eq + Inc)" value={formatINR(liabilities)} hint="Integer paise GL" />
        <StatCard
          label="Trial Balance Posture"
          value={assets === liabilities ? "Balanced" : "Variance"}
          tone={assets === liabilities ? "success" : "warning"}
          hint={`Diff: ${formatINR(Math.abs(assets - liabilities))}`}
        />
      </div>

      <Card>
        <CardHeader title="General ledger chart of accounts" subtitle="Posted records are immutable — corrections use compensating reversal entries" />
        <div className="scroll-thin overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-line text-xs text-muted">
                <th className="px-5 py-3 font-medium">GL Code</th>
                <th className="px-5 py-3 font-medium">Account Name</th>
                <th className="px-5 py-3 font-medium">Classification</th>
                <th className="px-5 py-3 font-medium text-right">Balance (INR)</th>
              </tr>
            </thead>
            <tbody>
              {data.ledgerAccounts.map((g) => (
                <tr key={g.id} className="border-b border-line/70 last:border-0">
                  <td className="px-5 py-3 font-mono text-xs font-semibold text-ink">{g.code}</td>
                  <td className="px-5 py-3 text-ink">{g.name}</td>
                  <td className="px-5 py-3 text-xs text-muted">{g.type}</td>
                  <td className="px-5 py-3 text-right tabular font-mono text-xs font-semibold text-ink">
                    {formatINR(g.balancePaise)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Card>
        <CardHeader title="Immutable journal entries" subtitle="Every entry satisfies Total Debits === Total Credits" />
        <div className="divide-y divide-line">
          {data.journals.map((j) => (
            <div key={j.id} className="p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
                    <span className="font-mono font-semibold text-ink">{j.reference}</span>
                    <span aria-hidden>·</span>
                    <span>{j.channel.replaceAll("_", " ")}</span>
                    <span aria-hidden>·</span>
                    <span className="tabular">{formatDateTime(j.postedAt)}</span>
                    <span aria-hidden>·</span>
                    <StatusBadge status={j.status} />
                  </div>
                  <p className="mt-1 text-sm text-ink">{j.narration}</p>
                </div>
                {j.status === "POSTED" && !j.reversalOfId ? (
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() =>
                      mutate(
                        "ho.reverseJournal",
                        { journalId: j.id, reason: "Authorized Head Office compensating reversal" },
                        `Reversed ${j.reference}`,
                      )
                    }
                  >
                    <RotateCcw className="size-3.5" aria-hidden /> Reverse
                  </Button>
                ) : null}
              </div>
              <div className="mt-3 overflow-x-auto rounded-lg border border-line">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-line bg-surface2/60 text-muted">
                      <th className="px-3 py-2 font-medium">GL</th>
                      <th className="px-3 py-2 font-medium">Account</th>
                      <th className="px-3 py-2 font-medium text-right">Debit</th>
                      <th className="px-3 py-2 font-medium text-right">Credit</th>
                    </tr>
                  </thead>
                  <tbody>
                    {j.lines.map((l) => (
                      <tr key={l.id} className="border-b border-line/60 last:border-0">
                        <td className="px-3 py-2 font-mono text-ink">{l.ledgerAccountCode}</td>
                        <td className="px-3 py-2 text-muted">
                          {l.ledgerAccountName}
                          {l.accountNumber ? ` (${l.accountNumber})` : ""}
                        </td>
                        <td className="px-3 py-2 text-right tabular font-mono text-ink">
                          {l.debitPaise > 0 ? formatINR(l.debitPaise) : "—"}
                        </td>
                        <td className="px-3 py-2 text-right tabular font-mono text-ink">
                          {l.creditPaise > 0 ? formatINR(l.creditPaise) : "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
