"use client";

import { useState } from "react";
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
import { formatDateTime } from "@/lib/format";

interface ApprovalItem {
  id: string;
  actionType: string;
  title: string;
  summary: string | null;
  entityType: string;
  entityId: string;
  makerName: string;
  status: string;
  checkerName: string | null;
  comment: string | null;
  isOwnRequest: boolean;
  createdAt: string;
  decidedAt: string | null;
  payload: Record<string, unknown>;
}

export function BranchKycConsole() {
  const { data, loading, refreshing, error, refresh } = usePortalData<{ items: ApprovalItem[] }>(
    "/api/v1/branch/approvals?actionType=KYC_VERIFY",
  );
  const [notice, setNotice] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [decisionTarget, setDecisionTarget] = useState<{ item: ApprovalItem; decision: "APPROVED" | "REJECTED" } | null>(null);
  const [comment, setComment] = useState("");
  const [saving, setSaving] = useState(false);

  const items = data?.items ?? [];
  const pendingCount = items.filter((i) => i.status === "PENDING").length;

  const submitDecision = async () => {
    if (!decisionTarget) return;
    setActionError(null);
    setSaving(true);
    try {
      await apiFetch("/api/v1/branch/approvals", {
        method: "POST",
        body: JSON.stringify({
          approvalId: decisionTarget.item.id,
          decision: decisionTarget.decision,
          comment: comment.trim() || undefined,
        }),
      });
      setNotice(
        decisionTarget.decision === "APPROVED"
          ? `KYC approved for "${decisionTarget.item.title}". Customer is now ACTIVE and eligible for account opening.`
          : `KYC rejected for "${decisionTarget.item.title}".`,
      );
      setDecisionTarget(null);
      setComment("");
      await refresh();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Unable to process KYC decision.");
    } finally {
      setSaving(false);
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
          title="KYC verification queue"
          subtitle={`${pendingCount} pending verification request(s) in your branch — makers cannot self-approve their own submissions`}
          action={
            <Button size="sm" variant="secondary" onClick={() => void refresh()} disabled={refreshing}>
              <RefreshCw className={`size-3.5 ${refreshing ? "animate-spin" : ""}`} /> Refresh
            </Button>
          }
        />
        <CardBody>
          {items.length === 0 ? (
            <PortalEmptyState
              title="No KYC verification requests"
              description="Submitted customer KYC packets for your branch will appear here for checker approval."
            />
          ) : (
            <div className="space-y-3">
              {items.map((item) => {
                const customerId = typeof item.payload.customerId === "string" ? item.payload.customerId : null;
                const panMasked = typeof item.payload.panMasked === "string" ? item.payload.panMasked : null;
                const sigSerial = typeof item.payload.signatureSerialNo === "string" ? item.payload.signatureSerialNo : null;
                return (
                  <div key={item.id} className="rounded-2xl border border-line bg-surface p-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-sm font-bold text-ink">{item.title}</h3>
                          <StatusBadge status={item.status} />
                        </div>
                        <p className="text-xs text-muted">{item.summary ?? "Customer KYC packet awaiting verification."}</p>
                        <p className="font-mono text-[11px] text-muted">
                          CIF {item.entityId}
                          {panMasked ? ` · PAN ${panMasked}` : ""}
                          {sigSerial ? ` · Sig ${sigSerial}` : ""}
                        </p>
                        <p className="text-[11px] text-muted">
                          Maker: <strong className="text-ink">{item.makerName}</strong> · Submitted {formatDateTime(item.createdAt)}
                          {item.checkerName ? ` · Checker: ${item.checkerName}` : ""}
                        </p>
                        {item.comment ? (
                          <p className="text-[11px] text-ink">Checker note: {item.comment}</p>
                        ) : null}
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {customerId ? (
                          <Link
                            href={`/branch/customers/${customerId}`}
                            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 text-xs font-semibold text-ink hover:bg-surface2"
                          >
                            <Eye className="size-3.5" /> Inspect 360 &amp; docs
                          </Link>
                        ) : null}
                        {item.status === "PENDING" ? (
                          item.isOwnRequest ? (
                            <span className="inline-flex items-center gap-1 rounded-lg border border-amber-500/30 bg-amber-500/10 px-2.5 py-1.5 text-[11px] font-semibold text-amber-800 dark:text-amber-300">
                              <ShieldAlert className="size-3.5" /> Own submission — requires another checker
                            </span>
                          ) : (
                            <>
                              <Button
                                size="sm"
                                variant="secondary"
                                onClick={() => {
                                  setActionError(null);
                                  setComment("");
                                  setDecisionTarget({ item, decision: "REJECTED" });
                                }}
                              >
                                <XCircle className="size-3.5 text-rose-600" /> Reject
                              </Button>
                              <Button
                                size="sm"
                                onClick={() => {
                                  setActionError(null);
                                  setComment("");
                                  setDecisionTarget({ item, decision: "APPROVED" });
                                }}
                              >
                                <CheckCircle2 className="size-3.5" /> Approve KYC
                              </Button>
                            </>
                          )
                        ) : null}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardBody>
      </Card>

      <Dialog open={Boolean(decisionTarget)} onClose={() => !saving && setDecisionTarget(null)} maxWidth="xs" fullWidth>
        <DialogTitle sx={{ fontWeight: 700, fontSize: 18 }}>
          {decisionTarget?.decision === "APPROVED" ? "Approve customer KYC" : "Reject customer KYC"}
        </DialogTitle>
        <DialogContent>
          <div className="mt-1 space-y-3">
            <p className="text-xs text-muted">{decisionTarget?.item.title}</p>
            {actionError ? <MuiAlert severity="error" sx={{ borderRadius: 2 }}>{actionError}</MuiAlert> : null}
            <TextField
              fullWidth
              multiline
              rows={3}
              label="Checker remarks"
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder={
                decisionTarget?.decision === "APPROVED"
                  ? "Documents, photo, and signature verified"
                  : "Reason for rejection"
              }
            />
          </div>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5 }}>
          <MuiButton onClick={() => setDecisionTarget(null)} disabled={saving} color="inherit" variant="outlined">
            Cancel
          </MuiButton>
          <MuiButton
            variant="contained"
            color={decisionTarget?.decision === "REJECTED" ? "error" : "primary"}
            disabled={saving}
            onClick={() => void submitDecision()}
            startIcon={saving ? <CircularProgress size={16} color="inherit" /> : undefined}
          >
            {saving ? "Saving…" : decisionTarget?.decision === "APPROVED" ? "Confirm approval" : "Confirm rejection"}
          </MuiButton>
        </DialogActions>
      </Dialog>
    </div>
  );
}
