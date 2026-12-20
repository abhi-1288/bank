"use client";

import { useState } from "react";
import { Download, Mail, Printer } from "lucide-react";
import { Card, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { StatusBadge } from "@/components/ui/badge";
import { downloadCsv, useSandboxData } from "@/components/banking/portal-data-hook";
import { useApp } from "@/components/providers/app-providers";
import { formatDateTime, formatINR } from "@/lib/format";
import type { BankAccount, JournalEntry } from "@/lib/bank-engine/types";

interface StatementsSnapshot {
  accounts: BankAccount[];
  journals: JournalEntry[];
}

export function CustomerStatementsConsole() {
  const { data, loading } = useSandboxData<StatementsSnapshot>();
  const { notify } = useApp();
  const [accountFilter, setAccountFilter] = useState("ALL");
  const [search, setSearch] = useState("");
  const [fromDate, setFromDate] = useState("");

  if (loading || !data) return <div className="panel h-64 animate-pulse bg-surface2/60" />;

  const myNumbers = new Set(data.accounts.map((a) => a.accountNumber));

  const rows = data.journals
    .filter((j) => {
      const q = search.trim().toLowerCase();
      const matchesQ = !q || j.narration.toLowerCase().includes(q) || j.reference.toLowerCase().includes(q);
      const matchesAcc =
        accountFilter === "ALL" || j.lines.some((l) => l.accountNumber === accountFilter);
      const matchesDate = !fromDate || j.postedAt.slice(0, 10) >= fromDate;
      return matchesQ && matchesAcc && matchesDate;
    })
    .map((j) => {
      const line =
        (accountFilter !== "ALL"
          ? j.lines.find((l) => l.accountNumber === accountFilter)
          : j.lines.find((l) => l.accountNumber && myNumbers.has(l.accountNumber))) ?? j.lines[0];
      return {
        id: j.id,
        postedAt: j.postedAt,
        reference: j.reference,
        narration: j.narration,
        channel: j.channel,
        accountNumber: line?.accountNumber ?? "—",
        debitPaise: line?.debitPaise ?? 0,
        creditPaise: line?.creditPaise ?? 0,
        status: j.status,
      };
    });

  function handleCsvExport() {
    downloadCsv(
      "account-statement.csv",
      ["Date", "Reference", "Account", "Channel", "Narration", "Debit (INR)", "Credit (INR)", "Status"],
      rows.map((r) => [
        formatDateTime(r.postedAt),
        r.reference,
        r.accountNumber,
        r.channel,
        r.narration,
        (r.debitPaise / 100).toFixed(2),
        (r.creditPaise / 100).toFixed(2),
        r.status,
      ]),
    );
    notify("success", "Statement CSV downloaded");
  }

  return (
    <div className="space-y-5">
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <Select value={accountFilter} onChange={(e) => setAccountFilter(e.target.value)} className="h-10 w-56">
            <option value="ALL">All accounts</option>
            {data.accounts.map((a) => (
              <option key={a.id} value={a.accountNumber}>
                {a.accountNumber} ({a.productCode})
              </option>
            ))}
          </Select>
          <Input
            type="date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            className="h-10 w-40"
          />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search narration or ref…"
            className="h-10 w-56"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" variant="secondary" onClick={handleCsvExport}>
            <Download className="size-4" /> Export CSV
          </Button>
          <Button size="sm" variant="secondary" onClick={() => window.print()}>
            <Printer className="size-4" /> Print / PDF
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={() =>
              notify("info", "Email Statement (Sandbox)", "Statement PDF dispatch logged to Sandbox Email adapter.")
            }
          >
            <Mail className="size-4" /> Email (Sandbox)
          </Button>
        </div>
      </div>

      <Card>
        <CardHeader
          title="Account statement"
          subtitle={`${rows.length} ledger transaction(s) matching current filters`}
        />
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-line text-[11px] font-semibold uppercase tracking-wide text-muted">
              <tr>
                <th className="px-5 py-3">Date & Ref</th>
                <th className="px-4 py-3">Account</th>
                <th className="px-4 py-3">Narration</th>
                <th className="px-4 py-3">Channel</th>
                <th className="px-4 py-3 text-right">Debit</th>
                <th className="px-4 py-3 text-right">Credit</th>
                <th className="px-5 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {rows.map((r) => (
                <tr key={r.id} className="hover:bg-surface2/40">
                  <td className="px-5 py-3">
                    <p className="text-xs text-ink">{formatDateTime(r.postedAt)}</p>
                    <p className="font-mono text-[11px] text-muted">{r.reference}</p>
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-muted">{r.accountNumber}</td>
                  <td className="px-4 py-3 text-xs text-ink">{r.narration}</td>
                  <td className="px-4 py-3 font-mono text-[11px] text-muted">{r.channel}</td>
                  <td className="px-4 py-3 text-right font-mono text-xs text-ink tabular">
                    {r.debitPaise > 0 ? formatINR(r.debitPaise) : "—"}
                  </td>
                  <td className="px-4 py-3 text-right font-mono text-xs font-semibold text-emerald-600 dark:text-emerald-400 tabular">
                    {r.creditPaise > 0 ? formatINR(r.creditPaise) : "—"}
                  </td>
                  <td className="px-5 py-3"><StatusBadge status={r.status} /></td>
                </tr>
              ))}
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-10 text-center text-sm text-muted">
                    No transactions match the selected filters.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
