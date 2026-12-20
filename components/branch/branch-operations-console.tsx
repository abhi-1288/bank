"use client";

import { useState } from "react";
import { Card, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { StatusBadge } from "@/components/ui/badge";
import { ApprovalsConsole } from "@/components/head-office/approvals-console";
import { useSandboxData } from "@/components/banking/portal-data-hook";
import { formatDateTime, formatINR } from "@/lib/format";
import type { BankAccount, ChequeBookRecord, DisputeRecord } from "@/lib/bank-engine/types";

interface OpsSnapshot {
  accounts: BankAccount[];
  chequeBooks: ChequeBookRecord[];
  disputes: DisputeRecord[];
}

export function BranchOperationsConsole() {
  const { data, loading, mutate } = useSandboxData<OpsSnapshot>();
  const [tab, setTab] = useState<"ACCOUNTS" | "CHEQUES" | "DISPUTES" | "APPROVALS">("ACCOUNTS");
  const [lienInputs, setLienInputs] = useState<Record<string, string>>({});
  const [resolutionNotes, setResolutionNotes] = useState<Record<string, string>>({});

  if (loading || !data) return <div className="panel h-64 animate-pulse bg-surface2/60" />;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-1 rounded-lg bg-surface2 p-1 w-fit">
        {(
          [
            ["ACCOUNTS", "Account Controls"],
            ["CHEQUES", "Cheque Books"],
            ["DISPUTES", "Disputes & SLA"],
            ["APPROVALS", "Approvals Queue"],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
              tab === key ? "bg-surface text-ink shadow-sm" : "text-muted hover:text-ink"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === "APPROVALS" ? <ApprovalsConsole /> : null}

      {tab === "ACCOUNTS" ? (
        <Card>
          <CardHeader
            title="Account freeze, lien & lifecycle controls"
            subtitle="All control updates generate immutable audit trail entries"
          />
          <div className="divide-y divide-line">
            {data.accounts.map((acc) => (
              <div key={acc.id} className="flex flex-col gap-3 p-5 xl:flex-row xl:items-center xl:justify-between">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-mono font-bold text-ink">{acc.accountNumber}</span>
                    <span className="font-mono text-muted">{acc.ifsc}</span>
                    <StatusBadge status={acc.status} />
                    {acc.freezeMode !== "NONE" ? <StatusBadge status={acc.freezeMode} /> : null}
                  </div>
                  <p className="text-xs text-muted">
                    {acc.productName} · Ledger: <span className="font-mono font-semibold text-ink">{formatINR(acc.ledgerBalancePaise)}</span> · Lien:{" "}
                    <span className="font-mono font-semibold text-ink">{formatINR(acc.lienBalancePaise)}</span>
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() =>
                      mutate("branch.accountControl", { accountId: acc.id, freezeMode: "DEBIT_FREEZE" }, "Debit freeze applied")
                    }
                  >
                    Debit Freeze
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() =>
                      mutate("branch.accountControl", { accountId: acc.id, freezeMode: "FULL_FREEZE" }, "Full freeze applied")
                    }
                  >
                    Full Freeze
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() =>
                      mutate("branch.accountControl", { accountId: acc.id, freezeMode: "NONE", status: "ACTIVE" }, "Account unfrozen")
                    }
                  >
                    Unfreeze
                  </Button>
                  <Input
                    value={lienInputs[acc.id] ?? ""}
                    onChange={(e) => setLienInputs((p) => ({ ...p, [acc.id]: e.target.value }))}
                    placeholder="Lien ₹"
                    className="h-8 w-24 font-mono text-xs"
                  />
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      const val = lienInputs[acc.id];
                      if (!val) return;
                      void mutate(
                        "branch.accountControl",
                        { accountId: acc.id, lienDelta: val, reason: "Branch lien mark" },
                        "Lien updated",
                      );
                      setLienInputs((p) => ({ ...p, [acc.id]: "" }));
                    }}
                  >
                    Mark Lien
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </Card>
      ) : null}

      {tab === "CHEQUES" ? (
        <Card>
          <CardHeader title="Cheque book servicing" subtitle="Issue, dispatch, and track customer cheque books" />
          <div className="divide-y divide-line">
            {data.chequeBooks.map((cb) => (
              <div key={cb.id} className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="font-mono text-sm font-semibold text-ink">
                    Series {cb.startSerial} – {cb.endSerial}
                  </p>
                  <p className="text-xs text-muted">
                    Leaves used: {cb.leavesUsed} · Stopped: {cb.stoppedSerials.length} · Requested {formatDateTime(cb.requestedAt)}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge status={cb.status} />
                  {cb.status !== "ISSUED" && cb.status !== "DELIVERED" ? (
                    <Button
                      size="sm"
                      onClick={() => mutate("branch.issueChequeBook", { id: cb.id, status: "ISSUED" }, "Cheque book issued")}
                    >
                      Issue
                    </Button>
                  ) : null}
                  {cb.status === "ISSUED" ? (
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => mutate("branch.issueChequeBook", { id: cb.id, status: "DELIVERED" }, "Marked delivered")}
                    >
                      Mark Delivered
                    </Button>
                  ) : null}
                </div>
              </div>
            ))}
            {data.chequeBooks.length === 0 ? (
              <p className="px-5 py-10 text-center text-sm text-muted">No cheque book requests in queue.</p>
            ) : null}
          </div>
        </Card>
      ) : null}

      {tab === "DISPUTES" ? (
        <Card>
          <CardHeader title="Disputes & complaints resolution" subtitle="SLA due dates and resolution notes" />
          <div className="divide-y divide-line">
            {data.disputes.map((d) => (
              <div key={d.id} className="flex flex-col gap-3 p-5 lg:flex-row lg:items-center lg:justify-between">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-mono font-semibold text-brand">{d.caseRef}</span>
                    <span className="text-muted">{d.category}</span>
                    <StatusBadge status={d.status} />
                  </div>
                  <p className="text-sm font-semibold text-ink">{d.subject}</p>
                  <p className="text-xs text-muted">{d.description}</p>
                  {d.resolutionNote ? (
                    <p className="text-xs text-emerald-700 dark:text-emerald-400">Note: {d.resolutionNote}</p>
                  ) : null}
                </div>
                {d.status !== "RESOLVED" ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <Input
                      value={resolutionNotes[d.id] ?? ""}
                      onChange={(e) => setResolutionNotes((p) => ({ ...p, [d.id]: e.target.value }))}
                      placeholder="Resolution note…"
                      className="h-9 w-48"
                    />
                    <Button
                      size="sm"
                      onClick={() =>
                        mutate(
                          "branch.updateDispute",
                          { id: d.id, status: "RESOLVED", resolutionNote: resolutionNotes[d.id] || "Resolved by branch." },
                          `Dispute ${d.caseRef} resolved`,
                        )
                      }
                    >
                      Resolve
                    </Button>
                  </div>
                ) : null}
              </div>
            ))}
            {data.disputes.length === 0 ? (
              <p className="px-5 py-10 text-center text-sm text-muted">No disputes assigned to your branch.</p>
            ) : null}
          </div>
        </Card>
      ) : null}
    </div>
  );
}
