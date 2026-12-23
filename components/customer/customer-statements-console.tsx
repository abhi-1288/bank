"use client";

import { useMemo, useState } from "react";
import { Download, RefreshCw } from "lucide-react";
import { downloadCsv, usePortalData } from "@/components/banking/portal-data-hook";
import { PortalEmptyState, PortalErrorState, PortalLoadingSkeleton } from "@/components/ui/portal-data-state";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/badge";
import { formatDateTime, formatINR } from "@/lib/format";

interface StatementsPayload {
  accounts: Array<{ accountNumber: string; ifsc: string; balancePaise: number }>;
  entries: Array<{
    id: string;
    reference: string;
    channel: string;
    narration: string;
    status: string;
    accountNumber: string;
    debitPaise: number;
    creditPaise: number;
    postedAt: string;
  }>;
}

export function CustomerStatementsConsole() {
  const { data, loading, refreshing, error, refresh } = usePortalData<StatementsPayload>("/api/v1/customer/statements");
  const [accountFilter, setAccountFilter] = useState("");
  const [query, setQuery] = useState("");

  const filtered = useMemo(
    () =>
      (data?.entries ?? []).filter((e) => {
        if (accountFilter && e.accountNumber !== accountFilter) return false;
        if (!query) return true;
        return `${e.reference} ${e.narration} ${e.channel}`.toLowerCase().includes(query.toLowerCase());
      }),
    [data, accountFilter, query],
  );

  const exportCsv = () => {
    downloadCsv(
      "account-statement.csv",
      ["Date", "Reference", "Account", "Channel", "Narration", "Debit (INR)", "Credit (INR)", "Status"],
      filtered.map((e) => [
        e.postedAt,
        e.reference,
        e.accountNumber,
        e.channel,
        e.narration,
        (e.debitPaise / 100).toFixed(2),
        (e.creditPaise / 100).toFixed(2),
        e.status,
      ]),
    );
  };

  if (loading && !data) return <PortalLoadingSkeleton cards={0} rows={6} />;
  if (error || !data) {
    return (
      <PortalErrorState
        error={error ?? { message: "No response received.", status: 500, code: "EMPTY_RESPONSE", kind: "error" }}
        onRetry={() => void refresh()}
      />
    );
  }

  return (
    <Card>
      <CardHeader
        title="Account statements"
        subtitle="Verified PostgreSQL journal lines for your accounts"
        action={
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={accountFilter}
              onChange={(e) => setAccountFilter(e.target.value)}
              className="h-9 rounded-lg border border-line bg-surface px-2.5 font-mono text-xs text-ink"
            >
              <option value="">All accounts</option>
              {data.accounts.map((a) => (
                <option key={a.accountNumber} value={a.accountNumber}>{a.accountNumber}</option>
              ))}
            </select>
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search ref or narration…"
              className="h-9 w-48 rounded-lg border border-line bg-surface px-3 text-xs text-ink"
            />
            <Button size="sm" variant="secondary" onClick={() => void refresh()} disabled={refreshing}>
              <RefreshCw className={`size-3.5 ${refreshing ? "animate-spin" : ""}`} />
            </Button>
            <Button size="sm" onClick={exportCsv} disabled={filtered.length === 0}>
              <Download className="size-3.5" /> CSV
            </Button>
          </div>
        }
      />
      <CardBody>
        {filtered.length === 0 ? (
          <PortalEmptyState title="No statement entries" description="No transactions match the selected account or filter." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[700px] text-left text-xs">
              <thead>
                <tr className="border-b border-line text-[11px] font-semibold uppercase tracking-wider text-muted">
                  <th className="px-3 py-2.5">Date</th>
                  <th className="px-3 py-2.5">Reference</th>
                  <th className="px-3 py-2.5">Description</th>
                  <th className="px-3 py-2.5">Channel</th>
                  <th className="px-3 py-2.5 text-right">Debit</th>
                  <th className="px-3 py-2.5 text-right">Credit</th>
                  <th className="px-3 py-2.5 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line/60">
                {filtered.map((e) => (
                  <tr key={`${e.id}-${e.accountNumber}`} className="hover:bg-surface2/60">
                    <td className="px-3 py-2.5 text-muted">{formatDateTime(e.postedAt)}</td>
                    <td className="px-3 py-2.5 font-mono font-semibold text-ink">{e.reference}</td>
                    <td className="px-3 py-2.5 text-ink">{e.narration}</td>
                    <td className="px-3 py-2.5 text-muted">{e.channel}</td>
                    <td className="tabular px-3 py-2.5 text-right text-rose-700 dark:text-rose-300">
                      {e.debitPaise > 0 ? formatINR(e.debitPaise) : "—"}
                    </td>
                    <td className="tabular px-3 py-2.5 text-right text-emerald-700 dark:text-emerald-300">
                      {e.creditPaise > 0 ? formatINR(e.creditPaise) : "—"}
                    </td>
                    <td className="px-3 py-2.5 text-right"><StatusBadge status={e.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </CardBody>
    </Card>
  );
}
