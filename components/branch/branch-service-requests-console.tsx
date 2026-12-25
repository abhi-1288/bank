"use client";

import { useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { Headphones, Plus, RefreshCw } from "lucide-react";
import MuiAlert from "@mui/material/Alert";
import MuiButton from "@mui/material/Button";
import CircularProgress from "@mui/material/CircularProgress";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import MenuItem from "@mui/material/MenuItem";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import { usePortalData } from "@/components/banking/portal-data-hook";
import { PortalEmptyState, PortalErrorState, PortalLoadingSkeleton } from "@/components/ui/portal-data-state";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/badge";
import type { CustomerRow } from "@/components/customers/types";
import { apiFetch } from "@/lib/http/client";
import { formatDateTime } from "@/lib/format";

const CATEGORIES = [
  { value: "KYC_UPDATE", label: "KYC Update" },
  { value: "ADDRESS_CHANGE", label: "Address Change" },
  { value: "NOMINEE_UPDATE", label: "Nominee Update" },
  { value: "CHEQUE_BOOK", label: "Cheque Book" },
  { value: "CARD_REQUEST", label: "Card Request" },
  { value: "STATEMENT_REQUEST", label: "Statement Request" },
  { value: "PASSBOOK", label: "Passbook" },
  { value: "ACCOUNT_CLOSURE", label: "Account Closure" },
  { value: "GENERAL_INQUIRY", label: "General Inquiry" },
] as const;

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
  createdByName: string | null;
  assignedToName: string | null;
  resolutionNote: string | null;
  createdAt: string;
  resolvedAt: string | null;
}

export function BranchServiceRequestsConsole({ permissions = [] }: { permissions?: string[] }) {
  const canCreate = permissions.includes("tenant.customer.create") || permissions.includes("tenant.customer.update") || permissions.includes("portal.branch.access");
  const canUpdate = permissions.includes("tenant.customer.update") || permissions.includes("tenant.customer.verify") || permissions.includes("tenant.workflow.manage");

  const { data, loading, refreshing, error, refresh } = usePortalData<{ items: ServiceRequestItem[] }>(
    "/api/v1/branch/service-requests",
  );
  const { data: custData } = usePortalData<{ items: CustomerRow[] }>("/api/branch/customers?limit=150");

  const [statusFilter, setStatusFilter] = useState("");
  const [notice, setNotice] = useState<string | null>(null);

  const [createOpen, setCreateOpen] = useState(false);
  const [customerId, setCustomerId] = useState("");
  const [category, setCategory] = useState("GENERAL_INQUIRY");
  const [priority, setPriority] = useState("NORMAL");
  const [subject, setSubject] = useState("");
  const [description, setDescription] = useState("");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [updateTarget, setUpdateTarget] = useState<ServiceRequestItem | null>(null);
  const [nextStatus, setNextStatus] = useState("IN_PROGRESS");
  const [resolutionNote, setResolutionNote] = useState("");
  const [updating, setUpdating] = useState(false);
  const [updateError, setUpdateError] = useState<string | null>(null);

  const items = useMemo(() => data?.items ?? [], [data]);
  const customers = custData?.items ?? [];

  const filtered = useMemo(
    () => items.filter((item) => (!statusFilter ? true : item.status === statusFilter)),
    [items, statusFilter],
  );

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSaving(true);
    try {
      await apiFetch("/api/v1/branch/service-requests", {
        method: "POST",
        body: JSON.stringify({
          customerId,
          category,
          priority,
          subject: subject.trim(),
          description: description.trim(),
        }),
      });
      setCreateOpen(false);
      setCustomerId("");
      setSubject("");
      setDescription("");
      setNotice("Service request created and persisted in PostgreSQL.");
      await refresh();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Unable to create service request.");
    } finally {
      setSaving(false);
    }
  };

  const handleUpdate = async (e: FormEvent) => {
    e.preventDefault();
    if (!updateTarget) return;
    setUpdateError(null);
    setUpdating(true);
    try {
      await apiFetch("/api/v1/branch/service-requests", {
        method: "PATCH",
        body: JSON.stringify({
          requestId: updateTarget.id,
          status: nextStatus,
          resolutionNote: resolutionNote.trim() || undefined,
        }),
      });
      setNotice(`Service request ${updateTarget.requestRef} updated to ${nextStatus}.`);
      setUpdateTarget(null);
      setResolutionNote("");
      await refresh();
    } catch (err) {
      setUpdateError(err instanceof Error ? err.message : "Unable to update service request.");
    } finally {
      setUpdating(false);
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
          title="Branch service requests"
          subtitle="Track customer servicing tickets strictly scoped to your assigned branch"
          action={
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="h-9 rounded-lg border border-line bg-surface px-2.5 text-xs text-ink outline-none focus:border-brand"
              >
                <option value="">All statuses</option>
                <option value="OPEN">Open</option>
                <option value="IN_PROGRESS">In Progress</option>
                <option value="RESOLVED">Resolved</option>
                <option value="CLOSED">Closed</option>
                <option value="REJECTED">Rejected</option>
              </select>
              <Button size="sm" variant="secondary" onClick={() => void refresh()} disabled={refreshing}>
                <RefreshCw className={`size-3.5 ${refreshing ? "animate-spin" : ""}`} />
              </Button>
              {canCreate ? (
                <Button
                  size="sm"
                  onClick={() => {
                    setFormError(null);
                    setCreateOpen(true);
                  }}
                >
                  <Plus className="size-3.5" /> New request
                </Button>
              ) : null}
            </div>
          }
        />
        <CardBody>
          {filtered.length === 0 ? (
            <PortalEmptyState
              title="No service requests"
              description="Log cheque book, nominee update, address change, or inquiry tickets for branch customers."
            />
          ) : (
            <div className="space-y-3">
              {filtered.map((sr) => (
                <div key={sr.id} className="rounded-2xl border border-line bg-surface p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-brand">
                          <Headphones className="size-3.5" /> {sr.requestRef}
                        </span>
                        <h3 className="text-sm font-bold text-ink">{sr.subject}</h3>
                        <StatusBadge status={sr.priority} />
                        <StatusBadge status={sr.status} />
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
                      {sr.resolutionNote ? (
                        <p className="text-[11px] text-ink">Resolution: {sr.resolutionNote}</p>
                      ) : null}
                    </div>
                    {canUpdate ? (
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => {
                          setUpdateError(null);
                          setUpdateTarget(sr);
                          setNextStatus(sr.status === "OPEN" ? "IN_PROGRESS" : "RESOLVED");
                          setResolutionNote(sr.resolutionNote ?? "");
                        }}
                      >
                        Update status
                      </Button>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardBody>
      </Card>

      {/* Create Dialog */}
      <Dialog open={createOpen} onClose={() => !saving && setCreateOpen(false)} maxWidth="sm" fullWidth>
        <form onSubmit={(e) => void handleCreate(e)}>
          <DialogTitle sx={{ fontWeight: 700, fontSize: 18 }}>Create service request</DialogTitle>
          <DialogContent>
            <Stack spacing={2.25} sx={{ mt: 0.5 }}>
              {formError ? <MuiAlert severity="error" sx={{ borderRadius: 2 }}>{formError}</MuiAlert> : null}
              <TextField
                select
                required
                label="Branch customer"
                value={customerId}
                onChange={(e) => setCustomerId(e.target.value)}
              >
                {customers.map((c) => (
                  <MenuItem key={c.customer_id} value={c.customer_id}>
                    {c.full_name} ({c.customer_no})
                  </MenuItem>
                ))}
              </TextField>
              <div className="grid gap-3 sm:grid-cols-2">
                <TextField select label="Category" value={category} onChange={(e) => setCategory(e.target.value)}>
                  {CATEGORIES.map((c) => (
                    <MenuItem key={c.value} value={c.value}>
                      {c.label}
                    </MenuItem>
                  ))}
                </TextField>
                <TextField select label="Priority" value={priority} onChange={(e) => setPriority(e.target.value)}>
                  <MenuItem value="LOW">Low</MenuItem>
                  <MenuItem value="NORMAL">Normal</MenuItem>
                  <MenuItem value="HIGH">High</MenuItem>
                  <MenuItem value="URGENT">Urgent</MenuItem>
                </TextField>
              </div>
              <TextField
                required
                label="Subject"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                slotProps={{ htmlInput: { minLength: 3, maxLength: 200 } }}
              />
              <TextField
                required
                multiline
                rows={3}
                label="Description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                slotProps={{ htmlInput: { minLength: 5, maxLength: 1000 } }}
              />
            </Stack>
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 2.5 }}>
            <MuiButton onClick={() => setCreateOpen(false)} disabled={saving} color="inherit" variant="outlined">
              Cancel
            </MuiButton>
            <MuiButton
              type="submit"
              variant="contained"
              disabled={saving || !customerId}
              startIcon={saving ? <CircularProgress size={16} color="inherit" /> : undefined}
            >
              {saving ? "Saving…" : "Create request"}
            </MuiButton>
          </DialogActions>
        </form>
      </Dialog>

      {/* Update Status Dialog */}
      <Dialog open={Boolean(updateTarget)} onClose={() => !updating && setUpdateTarget(null)} maxWidth="xs" fullWidth>
        <form onSubmit={(e) => void handleUpdate(e)}>
          <DialogTitle sx={{ fontWeight: 700, fontSize: 18 }}>
            Update {updateTarget?.requestRef}
          </DialogTitle>
          <DialogContent>
            <Stack spacing={2.25} sx={{ mt: 0.5 }}>
              {updateError ? <MuiAlert severity="error" sx={{ borderRadius: 2 }}>{updateError}</MuiAlert> : null}
              <TextField select label="Status" value={nextStatus} onChange={(e) => setNextStatus(e.target.value)}>
                <MenuItem value="OPEN">Open</MenuItem>
                <MenuItem value="IN_PROGRESS">In Progress</MenuItem>
                <MenuItem value="RESOLVED">Resolved</MenuItem>
                <MenuItem value="CLOSED">Closed</MenuItem>
                <MenuItem value="REJECTED">Rejected</MenuItem>
              </TextField>
              <TextField
                multiline
                rows={3}
                label="Resolution note"
                value={resolutionNote}
                onChange={(e) => setResolutionNote(e.target.value)}
              />
            </Stack>
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 2.5 }}>
            <MuiButton onClick={() => setUpdateTarget(null)} disabled={updating} color="inherit" variant="outlined">
              Cancel
            </MuiButton>
            <MuiButton
              type="submit"
              variant="contained"
              disabled={updating}
              startIcon={updating ? <CircularProgress size={16} color="inherit" /> : undefined}
            >
              {updating ? "Updating…" : "Save status"}
            </MuiButton>
          </DialogActions>
        </form>
      </Dialog>
    </div>
  );
}
