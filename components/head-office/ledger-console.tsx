"use client";

import { useState } from "react";
import { RefreshCw, RotateCcw } from "lucide-react";
import { usePortalData } from "@/components/banking/portal-data-hook";
import { PortalEmptyState, PortalErrorState, PortalLoadingSkeleton } from "@/components/ui/portal-data-state";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/badge";
import { formatDateTime, formatINR } from "@/lib/format";

interface LedgerPayload {
  ledgerAccounts: Array<{
    id: string;
    code: string;
    name: string;
    type: string;
    balancePaise: number;
  }>;
  journals: Array<{
    id: string;
    reference: string;
    channel: string;
    narration: string;
    postedBy: string;
    postedAt: string;
    status: string;
    lines: Array<{
      ledgerAccountCode: string;
      accountNumber: string | null;
      debitPaise: number;
      creditPaise: number;
    }>;
  }>;
}

export function LedgerConsole() {
  const { data, loading, refreshing, error, refresh, mutate } = usePortalData<LedgerPayload>("/api/v1/head-office/ledger");
  const [reversingId, setReversingId] = useState<string | null>(null);
  const [reason, setReason] = useState("");

  const handleReverse = async (journalId: string) => {
    const trimmed = reason.trim();
    if (trimmed.length < 5) return;
    await mutate(
      "/api/v1/head-office/ledger",
      { method: "POST", body: { journalId, reason: trimmed } },
      "Compensating reversal posted",
    );
    setReversingId(null);
    setReason("");
  };

  if (loading && !data) return <PortalLoadingSkeleton cards={0} rows={7} />;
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
          title="Chart of accounts"
          subtitle="Integer-paise general ledger account balances"
          action={
            <Button size="sm" variant="secondary" onClick={() => void refresh()} disabled={refreshing}>
              <RefreshCw className={`size-3.5 ${refreshing ? "animate-spin" : ""}`} /> Refresh
            </Button>
          }
        />
        <CardBody>
          {data.ledgerAccounts.length === 0 ? (
            <PortalEmptyState title="No ledger accounts" description="Initialize chart of accounts for this tenant in PostgreSQL." />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[540px] text-left text-xs">
                <thead>
                  <tr className="border-b border-line text-[11px] font-semibold uppercase tracking-wider text-muted">
                    <th className="px-3 py-2">Code</th>
                    <th className="px-3 py-2">Account Name</th>
                    <th className="px-3 py-2">Type</th>
                    <th className="px-3 py-2 text-right">Balance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line/60">
                  {data.ledgerAccounts.map((a) => (
                    <tr key={a.id} className="hover:bg-surface2/60">
                      <td className="px-3 py-2.5 font-mono font-semibold text-ink">{a.code}</td>
                      <td className="px-3 py-2.5 font-medium text-ink">{a.name}</td>
                      <td className="px-3 py-2.5 text-muted">{a.type}</td>
                      <td className="tabular px-3 py-2.5 text-right font-semibold text-ink">{formatINR(a.balancePaise)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardBody>
      </Card>

      <Card>
        <CardHeader title="Double-entry journal register" subtitle="Immutable entries with compensating reversal support" />
        <CardBody>
          {data.journals.length === 0 ? (
            <PortalEmptyState title="No journal entries" description="Posted transactions will appear here as double-entry journals." />
          ) : (
            <div className="space-y-3">
              {data.journals.map((j) => {
                const totalDebit = j.lines.reduce((s, l) => s + l.debitPaise, 0);
                return (
                  <div key={j.id} className="rounded-xl border border-line bg-surface2/25 p-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs font-semibold text-ink">{j.reference}</span>
                          <StatusBadge status={j.status} />
                          <span className="text-[11px] text-muted">{j.channel}</span>
                        </div>
                        <p className="mt-1 text-xs text-ink">{j.narration}</p>
                        <p className="text-[11px] text-muted">Posted by {j.postedBy} · {formatDateTime(j.postedAt)}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="tabular text-sm font-bold text-ink">{formatINR(totalDebit)}</span>
                        {j.status === "POSTED" ? (
                          <Button size="sm" variant="secondary" onClick={() => setReversingId(reversingId === j.id ? null : j.id)}>
                            <RotateCcw className="size-3.5" /> Reverse
                          </Button>
                        ) : null}
                      </div>
                    </div>
                    {reversingId === j.id ? (
                      <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-line/60 pt-3">
                        <input
                          value={reason}
                          onChange={(e) => setReason(e.target.value)}
                          placeholder="Reason for compensating reversal (min 5 chars)…"
                          className="h-8 flex-1 rounded-lg border border-line bg-surface px-3 text-xs text-ink outline-none focus:border-brand"
                        />
                        <Button size="sm" variant="danger" disabled={reason.trim().length < 5} onClick={() => void handleReverse(j.id)}>
                          Post reversal
                        </Button>
                      </div>
                    ) : null}
                    <div className="mt-3 overflow-x-auto border-t border-line/50 pt-2">
                      <table className="w-full text-[11px]">
                        <tbody>
                          {j.lines.map((l, idx) => (
                            <tr key={idx}>
                              <td className="py-1 font-mono text-muted">GL {l.ledgerAccountCode}</td>
                              <td className="py-1 font-mono text-muted">{l.accountNumber ?? "—"}</td>
                              <td className="tabular py-1 text-right text-ink">{l.debitPaise > 0 ? `Dr ${formatINR(l.debitPaise)}` : ""}</td>
                              <td className="tabular py-1 text-right text-teal-700 dark:text-teal-300">{l.creditPaise > 0 ? `Cr ${formatINR(l.creditPaise)}` : ""}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardBody>
      </Card>
    </div>
  );
}
