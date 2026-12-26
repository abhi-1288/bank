"use client";

import { useMemo, useState, type FormEvent } from "react";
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
import { apiFetch } from "@/lib/http/client";
import { formatDateTime } from "@/lib/format";
import { SERVICE_REQUEST_CATEGORIES, SERVICE_REQUEST_STATUSES } from "@/lib/service-requests";

interface CustomerServiceRequest {
  id: string;
  requestRef: string;
  accountNumber: string | null;
  category: string;
  subject: string;
  description: string;
  priority: string;
  status: string;
  requestedBy: string;
  createdByName: string | null;
  forwardNote: string | null;
  forwardedByName: string | null;
  forwardedAt: string | null;
  verificationNote: string | null;
  verifiedByName: string | null;
  verifiedAt: string | null;
  approvalNote: string | null;
  approvedByName: string | null;
  approvedAt: string | null;
  resolutionNote: string | null;
  createdAt: string;
  resolvedAt: string | null;
}

interface CustomerServiceRequestsPayload {
  items: CustomerServiceRequest[];
  accounts: Array<{ id: string; account_number: string }>;
}

export function CustomerServiceRequestsConsole() {
  const { data, loading, refreshing, error, refresh } = usePortalData<CustomerServiceRequestsPayload>(
    "/api/v1/customer/service-requests",
  );
  const [statusFilter, setStatusFilter] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [category, setCategory] = useState("GENERAL_INQUIRY");
  const [priority, setPriority] = useState("NORMAL");
  const [accountId, setAccountId] = useState("");
  const [subject, setSubject] = useState("");
  const [description, setDescription] = useState("");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const items = useMemo(() => data?.items ?? [], [data]);
  const accounts = data?.accounts ?? [];
  const filtered = useMemo(
    () => items.filter((item) => (!statusFilter ? true : item.status === statusFilter)),
    [items, statusFilter],
  );

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSaving(true);
    try {
      const res = await apiFetch<{ serviceRequest: { requestRef: string } }>("/api/v1/customer/service-requests", {
        method: "POST",
        body: JSON.stringify({
          accountId: accountId || undefined,
          category,
          priority,
          subject: subject.trim(),
          description: description.trim(),
        }),
      });
      setCreateOpen(false);
      setSubject("");
      setDescription("");
      setAccountId("");
      setNotice(`Service request ${res.serviceRequest.requestRef} submitted to your branch.`);
      await refresh();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Unable to submit service request.");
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
          title="Service requests"
          subtitle="Request any banking service — your branch will forward it for verification and approval"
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
              <Button
                size="sm"
                onClick={() => {
                  setFormError(null);
                  setCreateOpen(true);
                }}
              >
                <Plus className="size-3.5" /> New request
              </Button>
            </div>
          }
        />
        <CardBody>
          {filtered.length === 0 ? (
            <PortalEmptyState
              title="No service requests"
              description="Submit a request for a cheque book, KYC update, card, statement, or any other service."
            />
          ) : (
            <div className="space-y-3">
              {filtered.map((sr) => (
                <div key={sr.id} className="rounded-2xl border border-line bg-surface p-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-brand">
                      <Headphones className="size-3.5" /> {sr.requestRef}
                    </span>
                    <h3 className="text-sm font-bold text-ink">{sr.subject}</h3>
                    <StatusBadge status={sr.priority} />
                    <StatusBadge status={sr.status} />
                  </div>
                  <p className="mt-1 text-xs text-muted">{sr.description}</p>
                  <p className="mt-1.5 text-[11px] text-muted">
                    {sr.category.replaceAll("_", " ")} · {formatDateTime(sr.createdAt)}
                    {sr.accountNumber ? ` · A/c ${sr.accountNumber}` : ""}
                  </p>
                  <div className="mt-2.5 flex flex-wrap gap-2 text-[11px]">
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
              ))}
            </div>
          )}
        </CardBody>
      </Card>

      <Dialog open={createOpen} onClose={() => !saving && setCreateOpen(false)} maxWidth="sm" fullWidth>
        <form onSubmit={(e) => void handleCreate(e)}>
          <DialogTitle sx={{ fontWeight: 700, fontSize: 18 }}>Request a service</DialogTitle>
          <DialogContent>
            <Stack spacing={2.25} sx={{ mt: 0.5 }}>
              {formError ? <MuiAlert severity="error" sx={{ borderRadius: 2 }}>{formError}</MuiAlert> : null}
              <div className="grid gap-3 sm:grid-cols-2">
                <TextField select required label="Service category" value={category} onChange={(e) => setCategory(e.target.value)}>
                  {SERVICE_REQUEST_CATEGORIES.map((c) => (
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
              {accounts.length > 0 ? (
                <TextField select label="Linked account (optional)" value={accountId} onChange={(e) => setAccountId(e.target.value)}>
                  <MenuItem value="">All / Customer level</MenuItem>
                  {accounts.map((a) => (
                    <MenuItem key={a.id} value={a.id}>
                      {a.account_number}
                    </MenuItem>
                  ))}
                </TextField>
              ) : null}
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
                label="Describe your request"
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
              disabled={saving}
              startIcon={saving ? <CircularProgress size={16} color="inherit" /> : undefined}
            >
              {saving ? "Submitting…" : "Submit request"}
            </MuiButton>
          </DialogActions>
        </form>
      </Dialog>
    </div>
  );
}
