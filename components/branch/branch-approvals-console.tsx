"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { CheckCircle2, Eye, RefreshCw, ShieldAlert, XCircle } from "lucide-react";
import MuiAlert from "@mui/material/Alert";
import MuiButton from "@mui/material/Button";
import CircularProgress from "@mui/material/CircularProgress";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import TextField from "@mui/material/TextField";
import { usePortalData } from "@/components/banking/portal-data-hook";
import { PortalEmptyState, PortalErrorState, PortalLoadingSkeleton } from "@/components/ui/portal-data-state";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/badge";
import { apiFetch } from "@/lib/http/client";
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
  isOwnRequest: boolean;
  createdAt: string;
  decidedAt: string | null;
  payload: Record<string, unknown>;
}

export function BranchApprovalsConsole({ permissions = [] }: { permissions?: string[] }) {
  const canVerifyKyc = permissions.includes("tenant.customer.verify");
  const canApproveAccount = permissions.includes("tenant.account.approve");
  const canApproveTx = permissions.includes("tenant.transaction.approve");

  const { data, loading, refreshing, error, refresh } = usePortalData<{ items: ApprovalItem[] }>(
    "/api/v1/branch/approvals",
  );
  const [statusFilter, setStatusFilter] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [target, setTarget] = useState<{ item: ApprovalItem; decision: "APPROVED" | "REJECTED" } | null>(null);
  const [comment, setComment] = useState("");
  const [saving, setSaving] = useState(false);

  const items = useMemo(() => data?.items ?? [], [data]);

  const filtered = useMemo(
    () =>
      items.filter((i) => {
        if (statusFilter && i.status !== statusFilter) return false;
        if (typeFilter && i.actionType !== typeFilter) return false;
        return true;
      }),
    [items, statusFilter, typeFilter],
  );

  const canDecide = (actionType: string) => {
    if (actionType === "KYC_VERIFY") return canVerifyKyc;
    if (actionType === "ACCOUNT_OPEN") return canApproveAccount;
    return canApproveTx || canApproveAccount;
  };

  const submitDecision = async () => {
    if (!target) return;
    setActionError(null);
    setSaving(true);
    try {
      await apiFetch("/api/v1/branch/approvals", {
        method: "POST",
        body: JSON.stringify({
          approvalId: target.item.id,
          decision: target.decision,
          comment: comment.trim() || undefined,
        }),
      });
      setNotice(`Decision recorded: ${target.item.title} → ${target.decision}.`);
      setTarget(null);
      setComment("");
      await refresh();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Unable to process approval decision.");
    } finally {
      setSaving(false);
    }
  };

  if (loading && !data) return <PortalLoadingSkeleton cards={3} rows={6} />;
  if (error) return <PortalErrorState error={error} onRetry={() => void refresh()} />;

  const pending = items.filter((i) => i.status === "PENDING").length;
  const approved = items.filter((i) => i.status === "APPROVED").length;
  const rejected = items.filter((i) => i.status === "REJECTED").length;

  return (
    <div className="space-y-5">
      {notice ? (
        <MuiAlert severity="success" onClose={() => setNotice(null)} sx={{ borderRadius: 2 }}>
          {notice}
        </MuiAlert>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-3">
        <Stat label="Pending checker review" value={String(pending)} />
        <Stat label="Approved" value={String(approved)} />
        <Stat label="Rejected" value={String(rejected)} />
      </div>

      <Card>
        <CardHeader
          title="Branch approval tracking"
          subtitle="Track KYC verifications, account openings, and maker-checker decisions scoped to your branch"
          action={
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
                className="h-9 rounded-lg border border-line bg-surface px-2.5 text-xs text-ink outline-none focus:border-brand"
              >
                <option value="">All types</option>
                <option value="KYC_VERIFY">KYC Verification</option>
                <option value="ACCOUNT_OPEN">Account Opening</option>
              </select>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="h-9 rounded-lg border border-line bg-surface px-2.5 text-xs text-ink outline-none focus:border-brand"
              >
                <option value="">All statuses</option>
                <option value="PENDING">Pending</option>
                <option value="APPROVED">Approved</option>
                <option value="REJECTED">Rejected</option>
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
              title="No approval requests found"
              description="Maker-checker submissions in your branch will appear here."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[880px] text-left text-xs">
                <thead>
                  <tr className="border-b border-line text-[11px] font-semibold uppercase tracking-wider text-muted">
                    <th className="px-3 py-2.5">Request</th>
                    <th className="px-3 py-2.5">Type</th>
                    <th className="px-3 py-2.5">Maker / Checker</th>
                    <th className="px-3 py-2.5 text-right">Amount</th>
                    <th className="px-3 py-2.5">Status</th>
                    <th className="px-3 py-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line/60">
                  {filtered.map((item) => {
                    const customerId = typeof item.payload.customerId === "string" ? item.payload.customerId : null;
                    const authorized = canDecide(item.actionType);
                    return (
                      <tr key={item.id} className="hover:bg-surface2/50">
                        <td className="px-3 py-3">
                          <div className="font-semibold text-ink">{item.title}</div>
                          <div className="text-[11px] text-muted">{item.summary ?? item.entityId}</div>
                          <div className="mt-0.5 text-[10px] text-muted">
                            SLA {item.slaHours}h · {formatDateTime(item.createdAt)}
                          </div>
                        </td>
                        <td className="px-3 py-3 font-mono text-[11px] font-semibold text-ink">
                          {item.actionType}
                        </td>
                        <td className="px-3 py-3 text-muted">
                          <div>Maker: <span className="text-ink">{item.makerName}</span></div>
                          {item.checkerName ? <div>Checker: <span className="text-ink">{item.checkerName}</span></div> : null}
                        </td>
                        <td className="px-3 py-3 text-right font-mono font-semibold text-ink">
                          {item.amountPaise ? formatINR(item.amountPaise) : "—"}
                        </td>
                        <td className="px-3 py-3">
                          <StatusBadge status={item.status} />
                          {item.comment ? <div className="mt-1 max-w-[180px] truncate text-[10px] text-muted">{item.comment}</div> : null}
                        </td>
                        <td className="px-3 py-3">
                          <div className="flex items-center justify-end gap-1.5">
                            {customerId ? (
                              <Link
                                href={`/branch/customers/${customerId}`}
                                className="inline-flex h-8 items-center gap-1 rounded-lg border border-line bg-surface px-2.5 text-[11px] font-semibold text-ink hover:bg-surface2"
                              >
                                <Eye className="size-3.5" /> 360
                              </Link>
                            ) : null}
                            {item.status === "PENDING" && authorized ? (
                              item.isOwnRequest ? (
                                <span className="inline-flex items-center gap-1 rounded-md bg-amber-500/10 px-2 py-1 text-[10px] font-semibold text-amber-800 dark:text-amber-300">
                                  <ShieldAlert className="size-3" /> Own request
                                </span>
                              ) : (
                                <>
                                  <Button
                                    size="sm"
                                    variant="secondary"
                                    onClick={() => {
                                      setActionError(null);
                                      setComment("");
                                      setTarget({ item, decision: "REJECTED" });
                                    }}
                                  >
                                    <XCircle className="size-3.5 text-rose-600" />
                                  </Button>
                                  <Button
                                    size="sm"
                                    onClick={() => {
                                      setActionError(null);
                                      setComment("");
                                      setTarget({ item, decision: "APPROVED" });
                                    }}
                                  >
                                    <CheckCircle2 className="size-3.5" /> Approve
                                  </Button>
                                </>
                              )
                            ) : null}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardBody>
      </Card>

      <Dialog open={Boolean(target)} onClose={() => !saving && setTarget(null)} maxWidth="xs" fullWidth>
        <DialogTitle sx={{ fontWeight: 700, fontSize: 18 }}>
          {target?.decision === "APPROVED" ? "Approve request" : "Reject request"}
        </DialogTitle>
        <DialogContent>
          <div className="mt-1 space-y-3">
            <p className="text-xs text-muted">{target?.item.title}</p>
            {actionError ? <MuiAlert severity="error" sx={{ borderRadius: 2 }}>{actionError}</MuiAlert> : null}
            <TextField
              fullWidth
              multiline
              rows={3}
              label="Checker comment"
              value={comment}
              onChange={(e) => setComment(e.target.value)}
            />
          </div>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5 }}>
          <MuiButton onClick={() => setTarget(null)} disabled={saving} color="inherit" variant="outlined">
            Cancel
          </MuiButton>
          <MuiButton
            variant="contained"
            color={target?.decision === "REJECTED" ? "error" : "primary"}
            disabled={saving}
            onClick={() => void submitDecision()}
            startIcon={saving ? <CircularProgress size={16} color="inherit" /> : undefined}
          >
            {saving ? "Processing…" : target?.decision === "APPROVED" ? "Approve" : "Reject"}
          </MuiButton>
        </DialogActions>
      </Dialog>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-line bg-surface px-4 py-3">
      <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">{label}</p>
      <p className="mt-1 text-xl font-bold text-ink">{value}</p>
    </div>
  );
}
