"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Building2, Eye, Pencil, Plus, RefreshCw, Search, ShieldOff, UserCheck, X } from "lucide-react";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/input";
import { DataTable, type Column } from "@/components/ui/data-table";
import { StatusBadge } from "@/components/ui/badge";
import { Alert, Skeleton } from "@/components/ui/feedback";
import { apiFetch } from "@/lib/http/client";
import { formatDateTime, formatINR } from "@/lib/format";
import { IFSC_REGEX } from "@/lib/bank-engine/math";

interface Branch {
  id: string;
  branchCode: string;
  ifsc: string;
  name: string;
  address: string | null;
  city: string;
  state: string | null;
  pinCode: string | null;
  contactPhone: string | null;
  contactEmail: string | null;
  openingDate: string;
  managerName: string | null;
  managerUserId: string | null;
  status: string;
  employeeCount: number;
  customerCount: number;
  accountCount: number;
}

interface EmployeeOption {
  id: string;
  employeeNo: string;
  fullName: string;
  branchName: string | null;
  status: string;
}

interface BranchDetails {
  branch: Branch;
  employees: Array<{ employee_id: string; employee_no: string; display_name: string; email: string; status: string; role_code: string | null }>;
  customers: Array<{ customer_id: string; customer_no: string; full_name: string; status: string; mobile: string | null }>;
  accounts: Array<{ id: string; account_number: string; status: string; ledger_balance_paise: string; full_name: string | null; product_name: string | null }>;
  performance: Array<{ date: string; journalCount: number; debitPaise: number; creditPaise: number }>;
  activity: Array<{ id: string; action: string; entityId: string | null; payload: Record<string, unknown>; createdAt: string }>;
}

const EMPTY_FORM = {
  name: "",
  branchCode: "",
  ifsc: "",
  address: "",
  city: "",
  state: "",
  pinCode: "",
  contactPhone: "",
  contactEmail: "",
  openingDate: "",
  managerName: "",
  managerUserId: "",
  status: "ACTIVE",
};

const PAGE_SIZE = 10;

export function BranchesConsole({ permissions = [] }: { permissions?: string[] }) {
  const searchParams = useSearchParams();
  const [branches, setBranches] = useState<Branch[]>([]);
  const [employeeOptions, setEmployeeOptions] = useState<EmployeeOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage] = useState(1);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Branch | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [details, setDetails] = useState<BranchDetails | null>(null);
  const [managerTarget, setManagerTarget] = useState<Branch | null>(null);
  const [managerUserId, setManagerUserId] = useState("");
  const [managerName, setManagerName] = useState("");
  const [confirmStatus, setConfirmStatus] = useState<{ branch: Branch; status: string } | null>(null);

  const canCreate = permissions.includes("tenant.branch.create");
  const canUpdate = permissions.includes("tenant.branch.update");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [branchRes, employeeRes] = await Promise.all([
        apiFetch<{ items: Branch[] }>("/api/v1/bank-admin/branches"),
        apiFetch<{ items: EmployeeOption[] }>("/api/v1/bank-admin/employees?limit=200"),
      ]);
      setBranches(branchRes.items);
      setEmployeeOptions(employeeRes.items.filter((e) => e.status === "ACTIVE"));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load branches.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    queueMicrotask(() => void load());
  }, [load]);

  useEffect(() => {
    if (searchParams.get("action") === "create" && canCreate) {
      queueMicrotask(() => {
        setEditing(null);
        setForm(EMPTY_FORM);
        setFormError(null);
        setFormOpen(true);
      });
    }
  }, [searchParams, canCreate]);

  const filtered = useMemo(
    () =>
      branches.filter(
        (b) =>
          (!statusFilter || b.status === statusFilter) &&
          (!query ||
            `${b.name} ${b.branchCode} ${b.ifsc} ${b.city} ${b.managerName ?? ""}`.toLowerCase().includes(query.toLowerCase())),
      ),
    [branches, query, statusFilter],
  );
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const visible = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  function openCreate() {
    setEditing(null);
    setForm(EMPTY_FORM);
    setFormError(null);
    setFormOpen(true);
  }

  function openEdit(branch: Branch) {
    setEditing(branch);
    setForm({
      name: branch.name,
      branchCode: branch.branchCode,
      ifsc: branch.ifsc,
      address: branch.address ?? "",
      city: branch.city,
      state: branch.state ?? "",
      pinCode: branch.pinCode ?? "",
      contactPhone: branch.contactPhone ?? "",
      contactEmail: branch.contactEmail ?? "",
      openingDate: branch.openingDate?.slice(0, 10) ?? "",
      managerName: branch.managerName ?? "",
      managerUserId: branch.managerUserId ?? "",
      status: branch.status,
    });
    setFormError(null);
    setFormOpen(true);
  }

  async function submitForm(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    if (!IFSC_REGEX.test(form.ifsc.trim().toUpperCase())) {
      setFormError("IFSC must be 11 characters: 4 letters, '0', then 6 letters/digits.");
      return;
    }
    setSaving(true);
    try {
      const payload = {
        name: form.name,
        branchCode: form.branchCode,
        ifsc: form.ifsc,
        address: form.address || undefined,
        city: form.city,
        state: form.state || undefined,
        pinCode: form.pinCode || undefined,
        contactPhone: form.contactPhone || undefined,
        contactEmail: form.contactEmail || undefined,
        openingDate: form.openingDate || undefined,
        managerName: form.managerName || undefined,
        managerUserId: form.managerUserId || undefined,
        status: form.status,
      };
      if (editing) {
        await apiFetch(`/api/v1/bank-admin/branches/${editing.id}`, {
          method: "PATCH",
          body: JSON.stringify(payload),
        });
      } else {
        await apiFetch("/api/v1/bank-admin/branches", { method: "POST", body: JSON.stringify(payload) });
      }
      setFormOpen(false);
      await load();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Unable to save branch.");
    } finally {
      setSaving(false);
    }
  }

  async function changeStatus(branch: Branch, status: string) {
    setConfirmStatus(null);
    try {
      await apiFetch(`/api/v1/bank-admin/branches/${branch.id}`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to change branch status.");
    }
  }

  async function openDetails(branch: Branch) {
    try {
      setDetails(await apiFetch<BranchDetails>(`/api/v1/bank-admin/branches/${branch.id}`));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load branch details.");
    }
  }

  async function saveManager(e: React.FormEvent) {
    e.preventDefault();
    if (!managerTarget) return;
    setFormError(null);
    try {
      await apiFetch(`/api/v1/bank-admin/branches/${managerTarget.id}`, {
        method: "PATCH",
        body: JSON.stringify({ managerUserId: managerUserId || undefined, managerName: managerName || undefined }),
      });
      setManagerTarget(null);
      await load();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Unable to assign manager.");
    }
  }

  const columns: Column<Branch>[] = [
    {
      key: "name",
      header: "Branch",
      render: (b) => (
        <div>
          <p className="font-semibold text-ink">{b.name}</p>
          <p className="text-[11px] text-muted">{b.branchCode} · {b.city}</p>
        </div>
      ),
    },
    { key: "ifsc", header: "IFSC", render: (b) => <span className="font-mono text-xs">{b.ifsc}</span> },
    { key: "manager", header: "Manager", render: (b) => b.managerName ?? <span className="text-muted">Unassigned</span> },
    { key: "counts", header: "Staff / Customers / Accounts", render: (b) => `${b.employeeCount} / ${b.customerCount} / ${b.accountCount}` },
    { key: "status", header: "Status", render: (b) => <StatusBadge status={b.status} /> },
    {
      key: "actions",
      header: "Actions",
      render: (b) => (
        <div className="flex flex-wrap items-center gap-1.5">
          <Button size="sm" variant="ghost" onClick={() => void openDetails(b)} title="View branch details">
            <Eye className="size-3.5" /> Details
          </Button>
          {canUpdate ? (
            <>
              <Button size="sm" variant="ghost" onClick={() => openEdit(b)} title="Edit branch">
                <Pencil className="size-3.5" /> Edit
              </Button>
              <Button size="sm" variant="ghost" onClick={() => { setManagerTarget(b); setManagerUserId(b.managerUserId ?? ""); setManagerName(b.managerName ?? ""); setFormError(null); }} title="Assign branch manager">
                <UserCheck className="size-3.5" /> Manager
              </Button>
              {b.status === "ACTIVE" ? (
                <Button size="sm" variant="ghost" onClick={() => setConfirmStatus({ branch: b, status: "SUSPENDED" })}>
                  <ShieldOff className="size-3.5" /> Suspend
                </Button>
              ) : (
                <Button size="sm" variant="ghost" onClick={() => void changeStatus(b, "ACTIVE")}>
                  Activate
                </Button>
              )}
            </>
          ) : null}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      {error ? (
        <Alert tone="danger" title="Branch operation failed">
          <pre className="whitespace-pre-wrap font-mono text-xs">{error}</pre>
        </Alert>
      ) : null}

      <Card>
        <CardHeader
          title="Branch directory"
          subtitle="Live PostgreSQL branches belonging to your bank"
          action={
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-3 size-4 text-muted" />
                <Input className="h-9 w-56 pl-9" value={query} onChange={(e) => { setQuery(e.target.value); setPage(1); }} placeholder="Search name, code, IFSC…" />
              </div>
              <Select className="h-9 w-36" value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}>
                <option value="">All statuses</option>
                <option value="ACTIVE">Active</option>
                <option value="SUSPENDED">Suspended</option>
                <option value="DRAFT">Draft</option>
                <option value="CLOSED">Closed</option>
              </Select>
              <Button size="sm" variant="secondary" onClick={() => void load()} disabled={loading}><RefreshCw className="size-3.5" /></Button>
              {canCreate ? <Button size="sm" onClick={openCreate}><Plus className="size-4" /> Create branch</Button> : null}
            </div>
          }
        />
        {loading ? (
          <CardBody><Skeleton className="h-52" /></CardBody>
        ) : (
          <DataTable columns={columns} rows={visible} empty="No branches match the current filters." />
        )}
        {!loading && filtered.length > PAGE_SIZE ? (
          <div className="flex items-center justify-between border-t border-line px-5 py-3 text-xs text-muted">
            <span>{filtered.length} branches · page {currentPage} of {totalPages}</span>
            <div className="flex gap-2">
              <Button size="sm" variant="secondary" disabled={currentPage <= 1} onClick={() => setPage(currentPage - 1)}>Previous</Button>
              <Button size="sm" variant="secondary" disabled={currentPage >= totalPages} onClick={() => setPage(currentPage + 1)}>Next</Button>
            </div>
          </div>
        ) : null}
      </Card>

      {formOpen ? (
        <Modal title={editing ? `Edit branch · ${editing.branchCode}` : "Create branch"} onClose={() => setFormOpen(false)}>
          {formError ? <Alert tone="danger" title="Could not save branch"><pre className="whitespace-pre-wrap font-mono text-xs">{formError}</pre></Alert> : null}
          <form onSubmit={submitForm} className="mt-4 grid gap-4 sm:grid-cols-2">
            <Field label="Branch name" htmlFor="b-name" className="sm:col-span-2">
              <Input id="b-name" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Andheri West Branch" />
            </Field>
            <Field label="Branch code" htmlFor="b-code" hint="Unique within the bank">
              <Input id="b-code" required value={form.branchCode} onChange={(e) => setForm({ ...form, branchCode: e.target.value.toUpperCase() })} placeholder="102" />
            </Field>
            <Field label="IFSC code" htmlFor="b-ifsc" hint="4 letters, 0, then 6 letters/digits">
              <Input id="b-ifsc" required value={form.ifsc} onChange={(e) => setForm({ ...form, ifsc: e.target.value.toUpperCase() })} placeholder="IRVX0000102" maxLength={11} />
            </Field>
            <Field label="Address" htmlFor="b-address" className="sm:col-span-2">
              <Input id="b-address" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} placeholder="Street, landmark" />
            </Field>
            <Field label="City" htmlFor="b-city">
              <Input id="b-city" required value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} />
            </Field>
            <Field label="State" htmlFor="b-state">
              <Input id="b-state" value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value })} />
            </Field>
            <Field label="PIN code" htmlFor="b-pin">
              <Input id="b-pin" value={form.pinCode} onChange={(e) => setForm({ ...form, pinCode: e.target.value })} />
            </Field>
            <Field label="Contact number" htmlFor="b-phone">
              <Input id="b-phone" value={form.contactPhone} onChange={(e) => setForm({ ...form, contactPhone: e.target.value })} />
            </Field>
            <Field label="Contact email" htmlFor="b-email">
              <Input id="b-email" type="email" value={form.contactEmail} onChange={(e) => setForm({ ...form, contactEmail: e.target.value })} />
            </Field>
            <Field label="Opening date" htmlFor="b-date">
              <Input id="b-date" type="date" value={form.openingDate} onChange={(e) => setForm({ ...form, openingDate: e.target.value })} />
            </Field>
            <Field label="Branch manager (employee)" htmlFor="b-manager-id">
              <Select id="b-manager-id" value={form.managerUserId} onChange={(e) => setForm({ ...form, managerUserId: e.target.value })}>
                <option value="">None / enter manually</option>
                {employeeOptions.map((e) => (
                  <option key={e.id} value={e.id}>{e.fullName} ({e.employeeNo}){e.branchName ? ` · ${e.branchName}` : ""}</option>
                ))}
              </Select>
            </Field>
            <Field label="Manager name" htmlFor="b-manager-name">
              <Input id="b-manager-name" value={form.managerName} onChange={(e) => setForm({ ...form, managerName: e.target.value })} placeholder="Optional when manager not in directory" />
            </Field>
            <Field label="Branch status" htmlFor="b-status">
              <Select id="b-status" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                <option value="ACTIVE">Active</option>
                <option value="DRAFT">Draft</option>
                <option value="SUSPENDED">Suspended</option>
                <option value="CLOSED">Closed</option>
              </Select>
            </Field>
            <div className="flex justify-end gap-2 border-t border-line pt-4 sm:col-span-2">
              <Button variant="secondary" onClick={() => setFormOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={saving}>{saving ? "Saving…" : editing ? "Save changes" : "Create branch"}</Button>
            </div>
          </form>
        </Modal>
      ) : null}

      {managerTarget ? (
        <Modal title={`Assign manager · ${managerTarget.name}`} onClose={() => setManagerTarget(null)}>
          {formError ? <Alert tone="danger" title="Assignment failed"><pre className="whitespace-pre-wrap font-mono text-xs">{formError}</pre></Alert> : null}
          <form onSubmit={saveManager} className="mt-4 space-y-4">
            <Field label="Select employee as manager" htmlFor="m-employee">
              <Select id="m-employee" value={managerUserId} onChange={(e) => setManagerUserId(e.target.value)}>
                <option value="">None / enter name manually</option>
                {employeeOptions.map((e) => (
                  <option key={e.id} value={e.id}>{e.fullName} ({e.employeeNo})</option>
                ))}
              </Select>
            </Field>
            <Field label="Manager name" htmlFor="m-name" hint="Used when no employee is selected">
              <Input id="m-name" value={managerName} onChange={(e) => setManagerName(e.target.value)} />
            </Field>
            <p className="text-xs text-muted">Manager assignment is recorded in the tenant audit log.</p>
            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setManagerTarget(null)}>Cancel</Button>
              <Button type="submit">Assign manager</Button>
            </div>
          </form>
        </Modal>
      ) : null}

      {confirmStatus ? (
        <Modal title={`${confirmStatus.status === "SUSPENDED" ? "Suspend" : "Activate"} branch?`} onClose={() => setConfirmStatus(null)}>
          <p className="text-sm text-muted">
            {confirmStatus.branch.name} ({confirmStatus.branch.branchCode}) will be set to <strong>{confirmStatus.status}</strong> in PostgreSQL.
          </p>
          <div className="mt-5 flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setConfirmStatus(null)}>Cancel</Button>
            <Button variant={confirmStatus.status === "SUSPENDED" ? "danger" : "primary"} onClick={() => void changeStatus(confirmStatus.branch, confirmStatus.status)}>
              Confirm {confirmStatus.status.toLowerCase()}
            </Button>
          </div>
        </Modal>
      ) : null}

      {details ? (
        <Modal title={`${details.branch.name} · ${details.branch.branchCode}`} onClose={() => setDetails(null)} wide>
          <div className="grid gap-4 sm:grid-cols-2">
            <DetailRow label="IFSC" value={details.branch.ifsc} />
            <DetailRow label="Status" value={<StatusBadge status={details.branch.status} />} />
            <DetailRow label="Location" value={`${details.branch.city}${details.branch.state ? `, ${details.branch.state}` : ""} ${details.branch.pinCode ?? ""}`} />
            <DetailRow label="Manager" value={details.branch.managerName ?? "Unassigned"} />
            <DetailRow label="Address" value={details.branch.address ?? "—"} />
            <DetailRow label="Contact" value={details.branch.contactPhone ?? "—"} />
            <DetailRow label="Opening date" value={details.branch.openingDate} />
            <DetailRow label="Counts" value={`${details.employees.length} staff · ${details.customers.length} customers · ${details.accounts.length} accounts`} />
          </div>
          <div className="mt-5 grid gap-4 lg:grid-cols-2">
            <div className="rounded-xl border border-line p-4">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-muted">Branch employees</h3>
              {details.employees.length === 0 ? <p className="mt-2 text-xs text-muted">No employees assigned.</p> : (
                <ul className="mt-2 space-y-1.5 text-xs">
                  {details.employees.map((e) => <li key={e.employee_id} className="flex justify-between gap-2"><span>{e.display_name} <span className="text-muted">({e.employee_no})</span></span><StatusBadge status={e.status} /></li>)}
                </ul>
              )}
            </div>
            <div className="rounded-xl border border-line p-4">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-muted">Branch accounts</h3>
              {details.accounts.length === 0 ? <p className="mt-2 text-xs text-muted">No accounts opened at this branch.</p> : (
                <ul className="mt-2 space-y-1.5 text-xs">
                  {details.accounts.map((a) => <li key={a.id} className="flex justify-between gap-2"><span className="font-mono">{a.account_number}</span><span>{formatINR(Number(a.ledger_balance_paise))}</span></li>)}
                </ul>
              )}
            </div>
            <div className="rounded-xl border border-line p-4">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-muted">Branch customers</h3>
              {details.customers.length === 0 ? <p className="mt-2 text-xs text-muted">No customers linked to this branch.</p> : (
                <ul className="mt-2 space-y-1.5 text-xs">
                  {details.customers.map((c) => <li key={c.customer_id} className="flex justify-between gap-2"><span>{c.full_name} <span className="text-muted">({c.customer_no})</span></span><StatusBadge status={c.status} /></li>)}
                </ul>
              )}
            </div>
            <div className="rounded-xl border border-line p-4">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-muted">Branch activity history</h3>
              {details.activity.length === 0 ? <p className="mt-2 text-xs text-muted">No branch audit events.</p> : (
                <ul className="mt-2 space-y-1.5 text-xs">
                  {details.activity.slice(0, 10).map((a) => <li key={a.id} className="flex justify-between gap-2"><span>{a.action.replaceAll(".", " · ")}</span><span className="text-muted">{formatDateTime(a.createdAt)}</span></li>)}
                </ul>
              )}
            </div>
          </div>
          {details.performance.length > 0 ? (
            <div className="mt-4 rounded-xl border border-line p-4">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-muted">Daily posted journal performance</h3>
              <ul className="mt-2 space-y-1.5 text-xs">
                {details.performance.slice(0, 10).map((p) => (
                  <li key={p.date} className="flex justify-between gap-2"><span>{p.date} · {p.journalCount} entries</span><span>Dr {formatINR(p.debitPaise)} / Cr {formatINR(p.creditPaise)}</span></li>
                ))}
              </ul>
            </div>
          ) : null}
        </Modal>
      ) : null}
    </div>
  );
}

function DetailRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="rounded-lg border border-line/70 px-3 py-2">
      <p className="text-[10px] font-semibold uppercase tracking-wider text-muted">{label}</p>
      <div className="mt-1 text-sm text-ink">{value}</div>
    </div>
  );
}

export function Modal({
  title,
  children,
  onClose,
  wide = false,
  width,
}: {
  title: string;
  children: React.ReactNode;
  onClose: () => void;
  wide?: boolean;
  width?: number;
}) {
  return (
    <div className="fixed inset-0 z-[1200] flex items-center justify-center overflow-y-auto bg-slate-900/45 p-4 sm:p-6" role="presentation" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        style={width ? { maxWidth: width } : undefined}
        className={`w-full ${!width ? (wide ? "max-w-4xl" : "max-w-2xl") : ""} my-auto rounded-xl border border-line bg-white shadow-2xl`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
          <h2 className="flex items-center gap-2 text-[15px] font-semibold text-ink"><Building2 className="size-4 text-brand" />{title}</h2>
          <button type="button" onClick={onClose} className="inline-flex size-8 items-center justify-center rounded-md text-muted hover:bg-surface hover:text-ink" aria-label="Close">
            <X className="size-4" />
          </button>
        </div>
        <div>{children}</div>
      </div>
    </div>
  );
}
