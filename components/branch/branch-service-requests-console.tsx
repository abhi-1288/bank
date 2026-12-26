"use client";

import { useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { Headphones, RefreshCw } from "lucide-react";
import MuiAlert from "@mui/material/Alert";
import MuiButton from "@mui/material/Button";
import CircularProgress from "@mui/material/CircularProgress";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import { usePortalData } from "@/components/banking/portal-data-hook";
import { PortalEmptyState, PortalErrorState, PortalLoadingSkeleton } from "@/components/ui/portal-data-state";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/badge";
import { apiFetch } from "@/lib/http/client";
import { formatDateTime } from "@/lib/format";
import { SERVICE_REQUEST_STATUSES } from "@/lib/service-requests";

type ActionType = "FORWARD_TO_VERIFY" | "VERIFY" | "APPROVE" | "REJECT";

interface ServiceRequestItem {
  id: string;
  requestRef: string;
  customerId: string;
  customerNo: string | null;
  customerName: string | null;
  accountNumber: string | null;
  category: string;
  subject: string;
  description: string;
  priority: string;
  status: string;
  requestedBy: string;
  createdByName: string | null;
  assignedToName: string | null;
  resolutionNote: string | null;
  forwardNote: string | null;
  forwardedByName: string | null;
  forwardedAt: string | null;
  verificationNote: string | null;
  verifiedByName: string | null;
  verifiedAt: string | null;
  approvalNote: string | null;
  approvedByName: string | null;
  approvedAt: string | null;
  createdAt: string;
  resolvedAt: string | null;
}

const ACTION_LABELS: Record<ActionType, string> = {
  FORWARD_TO_VERIFY: "Forward to verify",
  VERIFY: "Mark verified",
  APPROVE: "Approve request",
  REJECT: "Reject",
};

const ACTION_NOTES: Record<ActionType, string> = {
  FORWARD_TO_VERIFY: "Forward note (optional)",
  VERIFY: "Verification note (optional)",
  APPROVE: "Approval note (optional)",
  REJECT: "Reason for rejection",
};

export function BranchServiceRequestsConsole({ permissions = [] }: { permissions?: string[] }) {
  const isBranchWorkflowUser =
    permissions.includes("portal.branch.access") || permissions.includes("tenant.workflow.manage");
  const canForward =
    isBranchWorkflowUser ||
    permissions.includes("tenant.customer.update") ||
    permissions.includes("tenant.workflow.manage");
  const canVerify =
    isBranchWorkflowUser || permissions.includes("tenant.customer.verify") || permissions.includes("tenant.workflow.manage");
  const canApprove =
    isBranchWorkflowUser ||
    permissions.includes("tenant.customer.verify") ||
    permissions.includes("tenant.transaction.approve") ||
    permissions.includes("tenant.workflow.manage");
  const canReject = canForward || canVerify;

  const { data, loading, refreshing, error, refresh } = usePortalData<{ items: ServiceRequestItem[] }>(
    "/api/v1/branch/service-requests",
  );

  const [statusFilter, setStatusFilter] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const [actionTarget, setActionTarget] = useState<{ item: ServiceRequestItem; action: ActionType } | null>(null);
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const items = useMemo(() => data?.items ?? [], [data]);
  const filtered = useMemo(
    () => items.filter((item) => (!statusFilter ? true : item.status === statusFilter)),
    [items, statusFilter],
  );

  const actionsFor = (sr: ServiceRequestItem): ActionType[] => {
    if (["APPROVED", "RESOLVED", "CLOSED", "REJECTED"].includes(sr.status)) return [];
    const actions: ActionType[] = [];
    if ((sr.status === "OPEN" || sr.status === "IN_PROGRESS") && canForward) actions.push("FORWARD_TO_VERIFY");
    if (sr.status === "PENDING_VERIFICATION" && canVerify) actions.push("VERIFY");
    if ((sr.status === "VERIFIED" || sr.status === "PENDING_VERIFICATION") && canApprove) actions.push("APPROVE");
    if (canReject) actions.push("REJECT");
    return actions;
  };

  const submitAction = async (e: FormEvent) => {
    e.preventDefault();
    if (!actionTarget) return;
    setActionError(null);
    setSubmitting(true);
    try {
      await apiFetch("/api/v1/branch/service-requests", {
        method: "PATCH",
        body: JSON.stringify({
          requestId: actionTarget.item.id,
          action: actionTarget.action,
          note: note.trim() || undefined,
        }),
      });
      setNotice(`${actionTarget.item.requestRef}: ${ACTION_LABELS[actionTarget.action].toLowerCase()} completed.`);
      setActionTarget(null);
      setNote("");
      await refresh();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Unable to update service request.");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading && !data) return <PortalLoadingSkeleton cards={0} rows={5} />;
  if (error) return <PortalErrorState error={error} onRetry={() => void refresh()} />;

  return (
    <div className="space-y-5">
      {notice ? (
        <MuiAlert severity="success" onClose={() => setNotice(null)} sx={{ borderRadius: 2 }}>
          {notice}
        </MuiAlert>
      ) : null}

      <Card>
        <CardHeader
          title="Customer service requests"
          subtitle="Requests submitted by customers — forward for verification, verify, and approve"
          action={
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="h-9 rounded-lg border border-line bg-surface px-2.5 text-xs text-ink outline-none focus:border-brand"
              >
                <option value="">All statuses</option>
                {SERVICE_REQUEST_STATUSES.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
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
              title="No service requests"
              description="Customer-submitted cheque book, KYC update, card, statement, and other service requests appear here."
            />
          ) : (
            <div className="space-y-3">
              {filtered.map((sr) => {
                const actions = actionsFor(sr);
                return (
                  <div key={sr.id} className="rounded-2xl border border-line bg-surface p-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-brand">
                            <Headphones className="size-3.5" /> {sr.requestRef}
                          </span>
                          <h3 className="text-sm font-bold text-ink">{sr.subject}</h3>
                          <StatusBadge status={sr.priority} />
                          <StatusBadge status={sr.status} />
                          <span className="rounded-md border border-line px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-muted">
                            {sr.requestedBy === "CUSTOMER" ? "Customer submitted" : "Branch logged"}
                          </span>
                        </div>
                        <p className="text-xs text-muted">{sr.description}</p>
                        <p className="text-[11px] text-muted">
                          Customer:{" "}
                          <Link href={`/branch/customers/${sr.customerId}`} className="font-semibold text-ink hover:text-brand">
                            {sr.customerName ?? sr.customerNo ?? sr.customerId}
                          </Link>
                          {sr.accountNumber ? ` · A/c ${sr.accountNumber}` : ""} · {sr.category.replaceAll("_", " ")} ·{" "}
                          {formatDateTime(sr.createdAt)}
                        </p>
                        <div className="flex flex-wrap gap-2 pt-1 text-[11px]">
                          {sr.forwardedByName ? (
                            <span className="rounded-lg border border-line bg-surface2/50 px-2.5 py-1 text-muted">
                              Forwarded by <strong className="text-ink">{sr.forwardedByName}</strong>
                              {sr.forwardNote ? ` · ${sr.forwardNote}` : ""}
                            </span>
                          ) : null}
                          {sr.verifiedByName ? (
                            <span className="rounded-lg border border-line bg-surface2/50 px-2.5 py-1 text-muted">
                              Verified by <strong className="text-ink">{sr.verifiedByName}</strong>
                              {sr.verificationNote ? ` · ${sr.verificationNote}` : ""}
                            </span>
                          ) : null}
                          {sr.approvedByName ? (
                            <span className="rounded-lg border border-emerald-500/30 bg-emerald-500/5 px-2.5 py-1 text-emerald-700 dark:text-emerald-300">
                              Approved by <strong>{sr.approvedByName}</strong>
                              {sr.approvalNote ? ` · ${sr.approvalNote}` : ""}
                            </span>
                          ) : null}
                          {sr.resolutionNote && !sr.approvedByName ? (
                            <span className="rounded-lg border border-line bg-surface2/50 px-2.5 py-1 text-ink">
                              Note: {sr.resolutionNote}
                            </span>
                          ) : null}
                        </div>
                      </div>
                      {actions.length > 0 ? (
                        <div className="flex flex-wrap items-center gap-1.5">
                          {actions.map((action) => (
                            <Button
                              key={action}
                              size="sm"
                              variant={action === "APPROVE" ? "primary" : action === "REJECT" ? "danger" : "secondary"}
                              onClick={() => {
                                setActionError(null);
                                setNote("");
                                setActionTarget({ item: sr, action });
                              }}
                            >
                              {ACTION_LABELS[action]}
                            </Button>
                          ))}
                        </div>
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardBody>
      </Card>

      {/* Workflow Action Dialog */}
      <Dialog open={Boolean(actionTarget)} onClose={() => !submitting && setActionTarget(null)} maxWidth="xs" fullWidth>
        <form onSubmit={(e) => void submitAction(e)}>
          <DialogTitle sx={{ fontWeight: 700, fontSize: 18 }}>
            {actionTarget ? ACTION_LABELS[actionTarget.action] : ""}
          </DialogTitle>
          <DialogContent>
            <Stack spacing={2.25} sx={{ mt: 0.5 }}>
              {actionError ? <MuiAlert severity="error" sx={{ borderRadius: 2 }}>{actionError}</MuiAlert> : null}
              <p className="text-xs text-muted">
                {actionTarget?.item.requestRef} · {actionTarget?.item.subject}
              </p>
              <TextField
                multiline
                rows={3}
                label={actionTarget ? ACTION_NOTES[actionTarget.action] : "Note"}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                slotProps={{ htmlInput: { maxLength: 500 } }}
              />
            </Stack>
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 2.5 }}>
            <MuiButton onClick={() => setActionTarget(null)} disabled={submitting} color="inherit" variant="outlined">
              Cancel
            </MuiButton>
            <MuiButton
              type="submit"
              variant="contained"
              color={actionTarget?.action === "REJECT" ? "error" : "primary"}
              disabled={submitting}
              startIcon={submitting ? <CircularProgress size={16} color="inherit" /> : undefined}
            >
              {submitting ? "Saving…" : "Confirm"}
            </MuiButton>
          </DialogActions>
        </form>
      </Dialog>
    </div>
  );
}
