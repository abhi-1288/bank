"use client";

import { useState } from "react";
import { Card, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { StatusBadge } from "@/components/ui/badge";
import { useSandboxData } from "@/components/banking/portal-data-hook";
import { formatDateTime, formatINR } from "@/lib/format";
import type { ApprovalRequestRecord } from "@/lib/bank-engine/types";

export function ApprovalsConsole() {
  const { data, loading, mutate } = useSandboxData<{ approvals: ApprovalRequestRecord[] }>();
  const [filter, setFilter] = useState<"ALL" | "PENDING" | "APPROVED" | "REJECTED">("PENDING");
  const [comments, setComments] = useState<Record<string, string>>({});

  if (loading || !data) return <div className="panel h-64 animate-pulse bg-surface2/60" />;

  const items = data.approvals.filter((a) => filter === "ALL" || a.status === filter);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 rounded-lg bg-surface2 p-1">
          {(["PENDING", "APPROVED", "REJECTED", "ALL"] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setFilter(tab)}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                filter === tab ? "bg-surface text-ink shadow-sm" : "text-muted hover:text-ink"
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
        <p className="text-xs text-muted">
          Maker cannot approve their own restricted request (enforced server-side).
        </p>
      </div>

      <Card>
        <CardHeader title="Maker-checker approval queue" subtitle="Immutable approval decisions and SLA tracking" />
        <div className="divide-y divide-line">
          {items.map((req) => (
            <div key={req.id} className="flex flex-col gap-4 p-5 lg:flex-row lg:items-center lg:justify-between">
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
                  <span className="font-mono font-semibold text-brand">{req.actionType}</span>
                  <span aria-hidden>·</span>
                  <span>Maker: {req.makerName}</span>
                  <span aria-hidden>·</span>
                  <span>SLA {req.slaHours}h</span>
                  <span aria-hidden>·</span>
                  <StatusBadge status={req.status} />
                </div>
                <p className="text-sm font-semibold text-ink">{req.title}</p>
                <p className="text-xs text-muted">{req.summary}</p>
                {req.amountPaise ? (
                  <p className="tabular font-mono text-xs font-semibold text-ink">
                    Amount: {formatINR(req.amountPaise)}
                  </p>
                ) : null}
                {req.checkerName ? (
                  <p className="text-xs text-muted">
                    Decided by {req.checkerName} on {formatDateTime(req.decidedAt)} — {req.comment}
                  </p>
                ) : null}
              </div>

              {req.status === "PENDING" ? (
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                  <Input
                    value={comments[req.id] ?? ""}
                    onChange={(e) => setComments((c) => ({ ...c, [req.id]: e.target.value }))}
                    placeholder="Reviewer comment…"
                    className="h-9 w-full sm:w-52"
                  />
                  <Button
                    size="sm"
                    onClick={() =>
                      mutate(
                        "approval.decide",
                        { approvalId: req.id, decision: "APPROVED", comment: comments[req.id] ?? "" },
                        `Approved: ${req.title}`,
                      )
                    }
                  >
                    Approve
                  </Button>
                  <Button
                    size="sm"
                    variant="danger"
                    onClick={() =>
                      mutate(
                        "approval.decide",
                        { approvalId: req.id, decision: "REJECTED", comment: comments[req.id] ?? "Rejected on review" },
                        `Rejected: ${req.title}`,
                      )
                    }
                  >
                    Reject
                  </Button>
                </div>
              ) : null}
            </div>
          ))}
          {items.length === 0 ? (
            <p className="px-5 py-10 text-center text-sm text-muted">No approval requests match this filter.</p>
          ) : null}
        </div>
      </Card>
    </div>
  );
}
