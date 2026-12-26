"use client";

import { useMemo, useState } from "react";
import { Check, Clock3, RefreshCw, ShieldAlert, X } from "lucide-react";
import MuiAlert from "@mui/material/Alert";
import { usePortalData } from "@/components/banking/portal-data-hook";
import { PortalEmptyState, PortalErrorState, PortalLoadingSkeleton } from "@/components/ui/portal-data-state";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/badge";
import { apiFetch } from "@/lib/http/client";
import { formatDateTime, formatINR } from "@/lib/format";

interface ApprovalItem {
  id: string;
  bankName: string | null;
  branchId: string | null;
  branchName: string | null;
  branchCode: string | null;
  actionType: string;
  title: string;
  summary: string | null;
  amountPaise: number | null;
  entityType: string;
  entityId: string;
  makerUserId: string;
  makerName: string;
  status: string;
  checkerName: string | null;
  comment: string | null;
  slaHours: number;
  dueAt: string | null;
  isOverdue: boolean;
  isOwnRequest: boolean;
  createdAt: string;
  decidedAt: string | null;
}

interface ApprovalSummary {
  pending: number;
  approved: number;
  rejected: number;
  overdue: number;
  total: number;
}

export function BankAdminApprovalsConsole() {
  const { data, loading, refreshing, error, refresh } = usePortalData<{
    items: ApprovalItem[];
    summary: ApprovalSummary;
  }>("/api/v1/bank-admin/approvals");

  const [statusFilter, setStatusFilter] = useState("PENDING");
  const [actionTypeFilter, setActionTypeFilter] = useState("");
  const [comments, setComments] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const items = useMemo(() => data?.items ?? [], [data]);
  const summary = useMemo(
    () =>
      data?.summary ?? {
        pending: items.filter((i) => i.status === "PENDING").length,
        approved: items.filter((i) => i.status === "APPROVED").length,
        rejected: items.filter((i) => i.status === "REJECTED").length,
        overdue: items.filter((i) => i.status === "PENDING" && i.isOverdue).length,
        total: items.length,
      },
    [data, items],
  );

  const actionTypes = useMemo(() => [...new Set(items.map((i) => i.actionType))].sort(), [items]);
  const filtered = useMemo(
    () =>
      items.filter((i) => {
        if (statusFilter && i.status !== statusFilter) return false;
        if (actionTypeFilter && i.actionType !== actionTypeFilter) return false;
        return true;
      }),
    [items, statusFilter, actionTypeFilter],
  );

  const decide = async (item: ApprovalItem, decision: "APPROVED" | "REJECTED") => {
    setActionError(null);
    setNotice(null);
    setBusyId(item.id);
    try {
      await apiFetch("/api/v1/bank-admin/approvals/decision", {
        method: "POST",
        body: JSON.stringify({
          approvalId: item.id,
          decision,
          comment: comments[item.id]?.trim() || undefined,
        }),
      });
      setNotice(`${item.title} → ${decision === "APPROVED" ? "Approved" : "Rejected"}.`);
      setComments((prev) => {
        const next = { ...prev };
        delete next[item.id];
        return next;
      });
      await refresh();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Unable to record approval decision.");
    } finally {
      setBusyId(null);
    }
  };

  if (loading && !data) return <PortalLoadingSkeleton cards={3} rows={6} />;
  if (error) return <PortalErrorState error={error} onRetry={() => void refresh()} />;

  return (
    <div className="space-y-5">
      {notice ? (
        <MuiAlert severity="success" onClose={() => setNotice(null)} sx={{ borderRadius: 2 }}>
          {notice}
        </MuiAlert>
      ) : null}
      {actionError ? (
        <MuiAlert severity="error" onClose={() => setActionError(null)} sx={{ borderRadius: 2 }}>
          {actionError}
        </MuiAlert>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Pending review" value={summary.pending} />
        <Stat label="Approved" value={summary.approved} />
        <Stat label="Rejected" value={summary.rejected} />
        <Stat label="SLA overdue" value={summary.overdue} tone={summary.overdue > 0 ? "warning" : "default"} />
      </div>

      <Card>
        <CardHeader
          title="Maker-checker approvals"
          subtitle="Tenant-wide queue · server-enforced separation of duties and atomic domain updates"
          action={
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="h-9 rounded-lg border border-line bg-surface px-2.5 text-xs text-ink outline-none focus:border-brand"
              >
                <option value="PENDING">Pending</option>
                <option value="APPROVED">Approved</option>
                <option value="REJECTED">Rejected</option>
                <option value="">All statuses</option>
              </select>
              <select
                value={actionTypeFilter}
                onChange={(e) => setActionTypeFilter(e.target.value)}
                className="h-9 rounded-lg border border-line bg-surface px-2.5 text-xs text-ink outline-none focus:border-brand"
              >
                <option value="">All types</option>
                {actionTypes.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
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
              title="No approval requests"
              description={
                statusFilter === "PENDING"
                  ? "The maker-checker queue is clear."
                  : "No approval requests match the selected filters."
              }
            />
          ) : (
            <div className="space-y-3">
              {filtered.map((item) => (
                <div key={item.id} className="rounded-xl border border-line bg-surface2/30 p-4">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-semibold text-ink">{item.title}</p>
                      <StatusBadge status={item.status} />
                      {item.status === "PENDING" && item.isOverdue ? (
                        <span className="inline-flex items-center gap-1 rounded-md bg-rose-500/10 px-2 py-0.5 text-[10px] font-semibold text-rose-700 dark:text-rose-300">
                          <Clock3 className="size-3" /> SLA overdue
                        </span>
                      ) : null}
                    </div>
                    <p className="text-xs text-muted">
                      {item.actionType} · {item.entityType}:{item.entityId} · Maker:{" "}
                      <span className="font-medium text-ink">{item.makerName}</span>
                    </p>
                    <p className="text-[11px] text-muted">
                      {item.bankName ? `Bank: ${item.bankName} · ` : ""}
                      {item.branchId && item.branchName
                        ? `Branch created: ${item.branchName}${item.branchCode ? ` (${item.branchCode})` : ""}`
                        : "Branch created: —"}
                      {item.amountPaise !== null ? (
                        <>
                          {" · "}Amount: <span className="tabular font-semibold text-ink">{formatINR(item.amountPaise)}</span>
                        </>
                      ) : null}
                      {" · "}SLA {item.slaHours}h · Submitted {formatDateTime(item.createdAt)}
                    </p>
                  </div>

                  {item.status === "PENDING" ? (
                    item.isOwnRequest ? (
                      <p className="mt-3 flex items-center gap-1.5 border-t border-line/60 pt-3 text-xs text-warning">
                        <ShieldAlert className="size-3.5 shrink-0" />
                        Own request — maker-checker policy prevents deciding your own submission.
                      </p>
                    ) : (
                      <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-line/60 pt-3">
                        <input
                          value={comments[item.id] ?? ""}
                          onChange={(e) => setComments((prev) => ({ ...prev, [item.id]: e.target.value }))}
                          placeholder="Reviewer note (optional)…"
                          maxLength={400}
                          className="h-8 min-w-[200px] flex-1 rounded-lg border border-line bg-surface px-3 text-xs text-ink outline-none focus:border-brand"
                        />
                        <Button
                          size="sm"
                          disabled={busyId === item.id}
                          onClick={() => void decide(item, "APPROVED")}
                        >
                          <Check className="size-3.5" /> Approve
                        </Button>
                        <Button
                          size="sm"
                          variant="danger"
                          disabled={busyId === item.id}
                          onClick={() => void decide(item, "REJECTED")}
                        >
                          <X className="size-3.5" /> Reject
                        </Button>
                      </div>
                    )
                  ) : (
                    <p className="mt-2 border-t border-line/60 pt-2 text-xs text-muted">
                      Decided by <span className="font-medium text-ink">{item.checkerName ?? "Reviewer"}</span>
                      {item.decidedAt ? ` · ${formatDateTime(item.decidedAt)}` : ""}
                      {item.comment ? ` · “${item.comment}”` : ""}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </CardBody>
      </Card>
    </div>
  );
}

function Stat({ label, value, tone = "default" }: { label: string; value: number; tone?: "default" | "warning" }) {
  return (
    <div className="rounded-2xl border border-line bg-surface px-4 py-3">
      <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">{label}</p>
      <p className={`mt-1 text-xl font-bold ${tone === "warning" ? "text-warning" : "text-ink"}`}>{value}</p>
    </div>
  );
}
