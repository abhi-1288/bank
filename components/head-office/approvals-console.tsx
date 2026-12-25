"use client";

import { useMemo, useState } from "react";
import { Check, RefreshCw, X } from "lucide-react";
import { usePortalData } from "@/components/banking/portal-data-hook";
import { PortalEmptyState, PortalErrorState, PortalLoadingSkeleton } from "@/components/ui/portal-data-state";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/badge";
import { formatDateTime, formatINR } from "@/lib/format";

interface ApprovalItem {
  id: string;
  actionType: string;
  title: string;
  summary: string | null;
  amountPaise: number | null;
  entityType: string;
  entityId: string;
  makerName: string;
  status: string;
  checkerName: string | null;
  comment: string | null;
  slaHours: number;
  createdAt: string;
}

export function ApprovalsConsole() {
  const { data, loading, refreshing, error, refresh, mutate } = usePortalData<{ items: ApprovalItem[] }>(
    "/api/v1/head-office/approvals",
  );
  const [statusFilter, setStatusFilter] = useState("PENDING");
  const [comments, setComments] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const items = data?.items ?? [];
    if (!statusFilter) return items;
    return items.filter((item) => item.status === statusFilter);
  }, [data, statusFilter]);

  const decide = async (approvalId: string, decision: "APPROVED" | "REJECTED") => {
    setBusyId(approvalId);
    await mutate(
      "/api/v1/head-office/approvals",
      {
        method: "POST",
        body: { approvalId, decision, comment: comments[approvalId]?.trim() || undefined },
      },
      decision === "APPROVED" ? "Request approved" : "Request rejected",
    );
    setBusyId(null);
  };

  if (loading && !data) return <PortalLoadingSkeleton cards={0} rows={6} />;
  if (error) return <PortalErrorState error={error} onRetry={() => void refresh()} />;

  return (
    <Card>
      <CardHeader
        title="Maker-checker approvals"
        subtitle="Server-enforced separation of duties: makers cannot approve their own requests"
        action={
          <div className="flex items-center gap-2">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="h-9 rounded-lg border border-line bg-surface px-2.5 text-xs text-ink outline-none focus:border-brand"
            >
              <option value="PENDING">Pending</option>
              <option value="APPROVED">Approved</option>
              <option value="REJECTED">Rejected</option>
              <option value="">All requests</option>
            </select>
            <Button size="sm" variant="secondary" onClick={() => void refresh()} disabled={refreshing}>
              <RefreshCw className={`size-3.5 ${refreshing ? "animate-spin" : ""}`} />
            </Button>
          </div>
        }
      />
      <CardBody>
        {filtered.length === 0 ? (
          <PortalEmptyState
            title="No approval items"
            description={statusFilter === "PENDING" ? "The maker-checker queue is completely clear." : "No requests match this status filter."}
          />
        ) : (
          <div className="space-y-3">
            {filtered.map((item) => (
              <div key={item.id} className="rounded-xl border border-line bg-surface2/30 p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-semibold text-ink">{item.title}</p>
                      <StatusBadge status={item.status} />
                    </div>
                    <p className="text-xs text-muted">
                      {item.actionType} · {item.entityType}:{item.entityId} · Maker: <span className="font-medium text-ink">{item.makerName}</span> · SLA {item.slaHours}h
                    </p>
                    <p className="text-[11px] text-muted">Submitted {formatDateTime(item.createdAt)}</p>
                  </div>
                  {item.amountPaise !== null ? (
                    <span className="tabular text-sm font-bold text-ink">{formatINR(item.amountPaise)}</span>
                  ) : null}
                </div>

                {item.status === "PENDING" ? (
                  <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-line/60 pt-3">
                    <input
                      value={comments[item.id] ?? ""}
                      onChange={(e) => setComments((prev) => ({ ...prev, [item.id]: e.target.value }))}
                      placeholder="Reviewer note (optional)…"
                      className="h-8 min-w-[200px] flex-1 rounded-lg border border-line bg-surface px-3 text-xs text-ink outline-none focus:border-brand"
                    />
                    <Button size="sm" disabled={busyId === item.id} onClick={() => void decide(item.id, "APPROVED")}>
                      <Check className="size-3.5" /> Approve
                    </Button>
                    <Button size="sm" variant="danger" disabled={busyId === item.id} onClick={() => void decide(item.id, "REJECTED")}>
                      <X className="size-3.5" /> Reject
                    </Button>
                  </div>
                ) : (
                  <p className="mt-2 border-t border-line/60 pt-2 text-xs text-muted">
                    Decided by <span className="font-medium text-ink">{item.checkerName ?? "Reviewer"}</span>
                    {item.comment ? ` · “${item.comment}”` : ""}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </CardBody>
    </Card>
  );
}
