"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  ArrowRightLeft,
  Award,
  Eye,
  KeyRound,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  UserPlus,
} from "lucide-react";
import MuiAlert from "@mui/material/Alert";
import MuiButton from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogContentText from "@mui/material/DialogContentText";
import DialogTitle from "@mui/material/DialogTitle";
import CircularProgress from "@mui/material/CircularProgress";
import IconButton from "@mui/material/IconButton";
import Menu from "@mui/material/Menu";
import MenuItem from "@mui/material/MenuItem";
import ListItemIcon from "@mui/material/ListItemIcon";
import ListItemText from "@mui/material/ListItemText";
import MoreHorizIcon from "@mui/icons-material/MoreHoriz";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/input";
import { DataTable, type Column } from "@/components/ui/data-table";
import { StatusBadge } from "@/components/ui/badge";
import { Alert, Skeleton } from "@/components/ui/feedback";
import { Modal } from "@/components/bank-admin/branches-console";
import { apiFetch } from "@/lib/http/client";
import { formatDateTime, formatShortDate } from "@/lib/format";

interface Employee {
  id: string;
  employeeNo: string;
  userId: string;
  fullName: string;
  email: string;
  mobile: string | null;
  userStatus: string;
  branchId: string | null;
  branchName: string | null;
  branchCode: string | null;
  department: string | null;
  designation: string | null;
  roleCodes: string[];
  signatureSerialNo: string | null;
  joiningDate: string;
  status: string;
  activeSessions: number;
  createdAt: string;
}

interface Catalog {
  departments: string[];
  designations: Array<{ title: string; department: string; level: number }>;
  roles: Array<{ code: string; name: string; scope: string }>;
  permissions: Array<{ code: string; description: string }>;
}

interface BranchOption {
  id: string;
  branchCode: string;
  name: string;
  city: string;
  status: string;
}

interface EmployeeDetails {
  employee: Employee;
  permissions: string[];
  loginHistory: Array<{
    id: string;
    portal: string;
    deviceLabel: string | null;
    issuedAt: string;
    lastSeenAt: string;
    expiresAt: string;
    revokedAt: string | null;
  }>;
  transfers: Array<{
    transfer_id: string;
    from_branch: string | null;
    to_branch: string | null;
    reason: string;
    status: string;
    created_at: string;
  }>;
  promotions: Array<{
    promotion_id: string;
    from_designation: string | null;
    to_designation: string;
    from_role_code: string | null;
    to_role_code: string;
    status: string;
    created_at: string;
  }>;
  activity: Array<{
    id: string;
    action: string;
    entityId: string | null;
    createdAt: string;
  }>;
  catalog: Catalog;
}

const EMPTY_CREATE = {
  fullName: "",
  email: "",
  mobile: "",
  employeeNo: "",
  branchId: "",
  department: "Operations",
  designation: "Teller",
  roleCode: "Teller",
  password: "",
  signatureSerialNo: "",
  joiningDate: "",
  status: "ACTIVE",
};

const PAGE_SIZE = 12;

export function EmployeesConsole({ permissions = [] }: { permissions?: string[] }) {
  const searchParams = useSearchParams();
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [branches, setBranches] = useState<BranchOption[]>([]);
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [branchFilter, setBranchFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage] = useState(1);

  const [createOpen, setCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState(EMPTY_CREATE);
  const [editTarget, setEditTarget] = useState<Employee | null>(null);
  const [editForm, setEditForm] = useState({
    fullName: "",
    email: "",
    mobile: "",
    branchId: "",
    department: "",
    designation: "",
    roleCodes: [] as string[],
    signatureSerialNo: "",
    joiningDate: "",
    status: "ACTIVE",
  });
  const [details, setDetails] = useState<EmployeeDetails | null>(null);
  const [transferTarget, setTransferTarget] = useState<Employee | null>(null);
  const [transferBranchId, setTransferBranchId] = useState("");
  const [transferReason, setTransferReason] = useState("");
  const [promoteTarget, setPromoteTarget] = useState<Employee | null>(null);
  const [promoteDesignation, setPromoteDesignation] = useState("");
  const [promoteRoleCode, setPromoteRoleCode] = useState("");
  const [promoteReason, setPromoteReason] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<Employee | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [actionMenu, setActionMenu] = useState<{ anchor: HTMLElement; employee: Employee } | null>(null);

  const canCreate = permissions.includes("tenant.employee.create");
  const canUpdate = permissions.includes("tenant.employee.update");
  const canTransfer = permissions.includes("tenant.employee.transfer");
  const canPromote = permissions.includes("tenant.employee.promote");
  const canManageRoles = permissions.includes("tenant.role.manage");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [employeeRes, branchRes, catalogRes] = await Promise.all([
        apiFetch<{ items: Employee[] }>("/api/v1/bank-admin/employees?limit=200"),
        apiFetch<{ items: BranchOption[] }>("/api/v1/bank-admin/branches"),
        apiFetch<Catalog>("/api/v1/bank-admin/catalog"),
      ]);
      setEmployees(employeeRes.items);
      setBranches(branchRes.items);
      setCatalog(catalogRes);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load employees.");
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
        setCreateForm(EMPTY_CREATE);
        setFormError(null);
        setCreateOpen(true);
      });
    }
  }, [searchParams, canCreate]);

  const filtered = useMemo(
    () =>
      employees.filter(
        (e) =>
          (!statusFilter || e.status === statusFilter) &&
          (!branchFilter || e.branchId === branchFilter) &&
          (!query ||
            `${e.fullName} ${e.email} ${e.employeeNo} ${e.signatureSerialNo ?? ""} ${e.designation ?? ""} ${e.branchName ?? ""}`
              .toLowerCase()
              .includes(query.toLowerCase())),
      ),
    [employees, query, branchFilter, statusFilter],
  );
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const visible = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  function openEdit(emp: Employee) {
    setEditTarget(emp);
    setEditForm({
      fullName: emp.fullName,
      email: emp.email,
      mobile: emp.mobile ?? "",
      branchId: emp.branchId ?? "",
      department: emp.department ?? "",
      designation: emp.designation ?? "",
      roleCodes: emp.roleCodes,
      signatureSerialNo: emp.signatureSerialNo ?? "",
      joiningDate: emp.joiningDate?.slice(0, 10) ?? "",
      status: emp.status,
    });
    setFormError(null);
  }

  async function submitCreate(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    setSaving(true);
    try {
      const created = await apiFetch<{ employee: { employeeNo: string; fullName: string } }>("/api/v1/bank-admin/employees", {
        method: "POST",
        body: JSON.stringify({
          ...createForm,
          mobile: createForm.mobile || undefined,
          employeeNo: createForm.employeeNo || undefined,
          branchId: createForm.branchId || undefined,
          signatureSerialNo: createForm.signatureSerialNo || undefined,
          joiningDate: createForm.joiningDate || undefined,
        }),
      });
      setCreateOpen(false);
      setNotice(`Employee ${created.employee.fullName} (${created.employee.employeeNo}) created in PostgreSQL.`);
      await load();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Unable to create employee.");
    } finally {
      setSaving(false);
    }
  }

  async function submitEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editTarget) return;
    setFormError(null);
    setSaving(true);
    try {
      const payload: Record<string, unknown> = {
        fullName: editForm.fullName,
        email: editForm.email,
        mobile: editForm.mobile,
        status: editForm.status,
        signatureSerialNo: editForm.signatureSerialNo,
        joiningDate: editForm.joiningDate || undefined,
      };
      if (editForm.branchId) payload.branchId = editForm.branchId;
      if (editForm.department) payload.department = editForm.department;
      if (editForm.designation) payload.designation = editForm.designation;
      if (canManageRoles && editForm.roleCodes.length) payload.roleCodes = editForm.roleCodes;
      else if (editForm.roleCodes.length === 1) payload.roleCode = editForm.roleCodes[0];
      await apiFetch(`/api/v1/bank-admin/employees/${editTarget.id}`, {
        method: "PATCH",
        body: JSON.stringify(payload),
      });
      setEditTarget(null);
      setNotice(`Employee ${editForm.fullName} updated and audited.`);
      await load();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Unable to update employee.");
    } finally {
      setSaving(false);
    }
  }

  async function openDetails(emp: Employee) {
    try {
      setDetails(await apiFetch<EmployeeDetails>(`/api/v1/bank-admin/employees/${emp.id}`));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load employee details.");
    }
  }

  async function submitTransfer(e: React.FormEvent) {
    e.preventDefault();
    if (!transferTarget) return;
    setFormError(null);
    setSaving(true);
    try {
      await apiFetch(`/api/v1/bank-admin/employees/${transferTarget.id}/transfer`, {
        method: "POST",
        body: JSON.stringify({ toBranchId: transferBranchId, reason: transferReason }),
      });
      setTransferTarget(null);
      setNotice(`${transferTarget.fullName} transferred and their active sessions revoked.`);
      await load();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Unable to transfer employee.");
    } finally {
      setSaving(false);
    }
  }

  async function submitPromotion(e: React.FormEvent) {
    e.preventDefault();
    if (!promoteTarget) return;
    setFormError(null);
    setSaving(true);
    try {
      await apiFetch(`/api/v1/bank-admin/employees/${promoteTarget.id}/promote`, {
        method: "POST",
        body: JSON.stringify({
          toDesignation: promoteDesignation,
          toRoleCode: promoteRoleCode,
          reason: promoteReason || undefined,
        }),
      });
      setPromoteTarget(null);
      setNotice(`${promoteTarget.fullName} promoted and audited.`);
      await load();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Unable to promote employee.");
    } finally {
      setSaving(false);
    }
  }

  async function revokeSessions(emp: Employee) {
    setError(null);
    try {
      const res = await apiFetch<{ revokedCount: number }>(`/api/v1/bank-admin/employees/${emp.id}/revoke-sessions`, {
        method: "POST",
      });
      setNotice(`Revoked ${res.revokedCount} active session(s) for ${emp.fullName}.`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to revoke sessions.");
    }
  }

  async function confirmDeleteEmployee() {
    if (!deleteTarget) return;
    setDeleteError(null);
    setDeleting(true);
    try {
      const res = await apiFetch<{ deleted: { employeeNo: string; fullName: string | null; revokedSessions: number } }>(
        `/api/v1/bank-admin/employees/${deleteTarget.id}`,
        { method: "DELETE" },
      );
      const targetName = res.deleted.fullName ?? deleteTarget.fullName;
      setNotice(
        `Deleted employee account ${targetName} (${res.deleted.employeeNo}) and revoked ${res.deleted.revokedSessions} session(s).`,
      );
      setDeleteTarget(null);
      if (details?.employee.id === deleteTarget.id) setDetails(null);
      await load();
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : "Unable to delete employee account.");
    } finally {
      setDeleting(false);
    }
  }

  const columns: Column<Employee>[] = [
    {
      key: "employee",
      header: "Employee",
      render: (e) => (
        <div className="flex items-center gap-2">
          <span className="font-medium text-[11px] truncate">{e.fullName}</span>
          <span className="text-[9px] text-muted">{e.employeeNo}</span>
        </div>
      ),
    },
    { key: "branch", header: "Branch", render: (e) => e.branchName ?? "Unassigned" },
    { key: "org", header: "Dept/Designation", render: (e) => `${e.department?.slice(0,8) ?? "—"} / ${e.designation?.slice(0,8) ?? "—"}` },
    { key: "roles", header: "Roles", render: (e) => e.roleCodes.slice(0,3).join(", ") || "—" },
    { key: "signature", header: "Sig. serial", render: (e) => <span className="text-[9px] font-mono truncate">{e.signatureSerialNo ?? "—"}</span> },
    { key: "sessions", header: "Sess.", render: (e) => (e.activeSessions ?? 0) > 0 ? <span className="inline-flex min-w-5 items-center justify-center rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700">{e.activeSessions}</span> : <span className="text-[9px] text-muted">0</span> },
    { key: "status", header: "Status", render: (e) => <StatusBadge status={e.status} /> },
    {
      key: "actions",
      header: "",
      render: (e) => (
        <IconButton
          size="small"
          aria-label={`Actions for ${e.fullName}`}
          onClick={(ev) => setActionMenu({ anchor: ev.currentTarget, employee: e })}
        >
          <MoreHorizIcon fontSize="small" />
        </IconButton>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      {error ? <Alert tone="danger" title="Employee operation failed"><pre className="whitespace-pre-wrap font-mono text-xs">{error}</pre></Alert> : null}
      {notice ? <Alert tone="success" title="Saved to PostgreSQL">{notice}</Alert> : null}

      <Card>
        <CardHeader
          title="Employee directory"
          subtitle="Live tenant-scoped employees, roles, branches, and active sessions"
          action={
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
              <div className="relative w-full sm:w-auto">
                <Search className="pointer-events-none absolute left-3 top-3 size-4 text-muted" />
                <Input className="h-9 w-full sm:w-64 pl-9" value={query} onChange={(e) => { setQuery(e.target.value); setPage(1); }} placeholder="Name, employee no…" />
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Select className="h-9 w-44" value={branchFilter} onChange={(e) => { setBranchFilter(e.target.value); setPage(1); }}>
                  <option value="">All branches</option>
                  {branches.map((b) => <option key={b.id} value={b.id}>{b.branchCode} · {b.name}</option>)}
                </Select>
                <Select className="h-9 w-36" value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}>
                  <option value="">All statuses</option>
                  <option value="ACTIVE">Active</option>
                  <option value="INVITED">Invited</option>
                  <option value="SUSPENDED">Suspended</option>
                  <option value="TERMINATED">Terminated</option>
                </Select>
                <Button size="sm" variant="secondary" onClick={() => void load()} disabled={loading}><RefreshCw className="size-3.5" /></Button>
                {canCreate ? <Button size="sm" onClick={() => { setCreateForm(EMPTY_CREATE); setFormError(null); setCreateOpen(true); }}><UserPlus className="size-4" /> Create employee</Button> : null}
              </div>
            </div>
          }
        />
        {loading ? <CardBody><Skeleton className="h-52" /></CardBody> : (
          <DataTable columns={columns} rows={visible} empty="No employees match the current filters." />
        )}
        {!loading && filtered.length > PAGE_SIZE ? (
          <div className="flex items-center justify-between border-t border-line px-5 py-3 text-xs text-muted">
            <span>{filtered.length} employees · page {currentPage} of {totalPages}</span>
            <div className="flex gap-2">
              <Button size="sm" variant="secondary" disabled={currentPage <= 1} onClick={() => setPage(currentPage - 1)}>Previous</Button>
              <Button size="sm" variant="secondary" disabled={currentPage >= totalPages} onClick={() => setPage(currentPage + 1)}>Next</Button>
            </div>
          </div>
        ) : null}
      </Card>


      <Menu
        anchorEl={actionMenu?.anchor ?? null}
        open={Boolean(actionMenu)}
        onClose={() => setActionMenu(null)}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
        transformOrigin={{ vertical: "top", horizontal: "right" }}
      >
        {actionMenu ? (() => {
          const e = actionMenu.employee;
          const close = () => setActionMenu(null);
          const items: React.ReactNode[] = [
            <MenuItem key="details" onClick={() => { close(); void openDetails(e); }}>
              <ListItemIcon><Eye className="size-4" /></ListItemIcon>
              <ListItemText>Details</ListItemText>
            </MenuItem>,
          ];
          if (canUpdate) items.push(
            <MenuItem key="edit" onClick={() => { close(); openEdit(e); }}>
              <ListItemIcon><Pencil className="size-4" /></ListItemIcon>
              <ListItemText>Edit</ListItemText>
            </MenuItem>
          );
          if (canTransfer) items.push(
            <MenuItem key="transfer" onClick={() => { close(); setTransferTarget(e); setTransferBranchId(""); setTransferReason(""); setFormError(null); }}>
              <ListItemIcon><ArrowRightLeft className="size-4" /></ListItemIcon>
              <ListItemText>Transfer</ListItemText>
            </MenuItem>
          );
          if (canPromote) items.push(
            <MenuItem key="promote" onClick={() => { close(); setPromoteTarget(e); setPromoteDesignation(catalog?.designations[0]?.title ?? ""); setPromoteRoleCode(catalog?.roles[0]?.code ?? ""); setPromoteReason(""); setFormError(null); }}>
              <ListItemIcon><Award className="size-4" /></ListItemIcon>
              <ListItemText>Promote</ListItemText>
            </MenuItem>
          );
          if (canUpdate && e.activeSessions > 0) items.push(
            <MenuItem key="revoke" onClick={() => { close(); void revokeSessions(e); }}>
              <ListItemIcon><KeyRound className="size-4" /></ListItemIcon>
              <ListItemText>Revoke sessions</ListItemText>
            </MenuItem>
          );
          if (canUpdate) items.push(
            <MenuItem key="delete" onClick={() => { close(); setDeleteError(null); setDeleteTarget(e); }} sx={{ color: "error.main" }}>
              <ListItemIcon><Trash2 className="size-4 text-red-600" /></ListItemIcon>
              <ListItemText>Delete</ListItemText>
            </MenuItem>
          );
          return items;
        })() : null}
      </Menu>
      {createOpen ? (
        <Modal title="Create employee identity" onClose={() => setCreateOpen(false)} width={720}>
          {formError ? <div className="px-5 pt-4"><Alert tone="danger" title="Could not create employee"><pre className="whitespace-pre-wrap font-mono text-xs">{formError}</pre></Alert></div> : null}
          <form onSubmit={submitCreate} className="px-5 py-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Full name" htmlFor="e-name">
                <Input id="e-name" required value={createForm.fullName} onChange={(e) => setCreateForm({ ...createForm, fullName: e.target.value })} placeholder="Priya Sharma" autoComplete="name" />
              </Field>
              <Field label="Work email" htmlFor="e-email">
                <Input id="e-email" type="email" required value={createForm.email} onChange={(e) => setCreateForm({ ...createForm, email: e.target.value })} placeholder="priya@irv.bank" autoComplete="email" />
              </Field>

              <Field label="Employee number" htmlFor="e-no" hint="Leave blank to auto-generate">
                <Input id="e-no" value={createForm.employeeNo} onChange={(e) => setCreateForm({ ...createForm, employeeNo: e.target.value.toUpperCase() })} placeholder="EMP-102" />
              </Field>
              <Field label="Mobile" htmlFor="e-mobile">
                <Input id="e-mobile" value={createForm.mobile} onChange={(e) => setCreateForm({ ...createForm, mobile: e.target.value })} placeholder="+91 98765 43210" autoComplete="tel" />
              </Field>

              <Field label="Branch" htmlFor="e-branch">
                <Select id="e-branch" value={createForm.branchId} onChange={(e) => setCreateForm({ ...createForm, branchId: e.target.value })}>
                  <option value="">Current session branch</option>
                  {branches.map((b) => <option key={b.id} value={b.id}>{b.branchCode} ? {b.name}</option>)}
                </Select>
              </Field>
              <Field label="Role" htmlFor="e-role">
                <Select id="e-role" value={createForm.roleCode} onChange={(e) => setCreateForm({ ...createForm, roleCode: e.target.value })}>
                  {catalog?.roles.map((r) => <option key={r.code} value={r.code}>{r.code} ? {r.name}</option>)}
                </Select>
              </Field>

              <Field label="Department" htmlFor="e-dept">
                <Select id="e-dept" value={createForm.department} onChange={(e) => setCreateForm({ ...createForm, department: e.target.value })}>
                  <option value="">None</option>
                  {catalog?.departments.map((d) => <option key={d} value={d}>{d}</option>)}
                </Select>
              </Field>
              <Field label="Designation" htmlFor="e-desig">
                <Select id="e-desig" value={createForm.designation} onChange={(e) => setCreateForm({ ...createForm, designation: e.target.value })}>
                  <option value="">None</option>
                  {catalog?.designations.map((d) => <option key={d.title} value={d.title}>{d.title}</option>)}
                </Select>
              </Field>

              <Field label="Signature serial" htmlFor="e-sig" hint="Defaults to SIG-<employee number>">
                <Input id="e-sig" value={createForm.signatureSerialNo} onChange={(e) => setCreateForm({ ...createForm, signatureSerialNo: e.target.value })} placeholder="SIG-EMP-102" />
              </Field>
              <Field label="Joining date" htmlFor="e-joining">
                <Input id="e-joining" type="date" value={createForm.joiningDate} onChange={(e) => setCreateForm({ ...createForm, joiningDate: e.target.value })} />
              </Field>

              <Field label="Initial status" htmlFor="e-status">
                <Select id="e-status" value={createForm.status} onChange={(e) => setCreateForm({ ...createForm, status: e.target.value })}>
                  <option value="ACTIVE">Active</option>
                  <option value="INVITED">Invited</option>
                </Select>
              </Field>
              <Field label="Initial password" htmlFor="e-password" hint="Must meet the bank password policy">
                <Input id="e-password" type="password" required value={createForm.password} onChange={(e) => setCreateForm({ ...createForm, password: e.target.value })} autoComplete="new-password" placeholder="Enter a strong password" />
              </Field>
            </div>

            <div className="mt-5 flex items-center justify-end gap-2 border-t border-line pt-4">
              <Button variant="secondary" type="button" onClick={() => setCreateOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={saving}>{saving ? "Creating?" : <><Plus className="size-4" /> Create employee</>}</Button>
            </div>
          </form>
        </Modal>
      ) : null}

      {editTarget ? (
        <Modal title={`Edit employee ? ${editTarget.employeeNo}`} onClose={() => setEditTarget(null)} width={720}>
          {formError ? <div className="px-5 pt-4"><Alert tone="danger" title="Could not update employee"><pre className="whitespace-pre-wrap font-mono text-xs">{formError}</pre></Alert></div> : null}
          <form onSubmit={submitEdit} className="px-5 py-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Full name" htmlFor="u-name"><Input id="u-name" required value={editForm.fullName} onChange={(e) => setEditForm({ ...editForm, fullName: e.target.value })} /></Field>
              <Field label="Work email" htmlFor="u-email"><Input id="u-email" type="email" required value={editForm.email} onChange={(e) => setEditForm({ ...editForm, email: e.target.value })} /></Field>
              <Field label="Mobile" htmlFor="u-mobile"><Input id="u-mobile" value={editForm.mobile} onChange={(e) => setEditForm({ ...editForm, mobile: e.target.value })} placeholder="+91 98765 43210" /></Field>
              <Field label="Branch" htmlFor="u-branch">
                <Select id="u-branch" value={editForm.branchId} onChange={(e) => setEditForm({ ...editForm, branchId: e.target.value })}>
                  <option value="">Keep current branch</option>
                  {branches.map((b) => <option key={b.id} value={b.id}>{b.branchCode} ? {b.name}</option>)}
                </Select>
              </Field>
              <Field label="Department" htmlFor="u-dept">
                <Select id="u-dept" value={editForm.department} onChange={(e) => setEditForm({ ...editForm, department: e.target.value })}>
                  <option value="">Keep current department</option>
                  {catalog?.departments.map((d) => <option key={d} value={d}>{d}</option>)}
                </Select>
              </Field>
              <Field label="Designation" htmlFor="u-desig">
                <Select id="u-desig" value={editForm.designation} onChange={(e) => setEditForm({ ...editForm, designation: e.target.value })}>
                  <option value="">Keep current designation</option>
                  {catalog?.designations.map((d) => <option key={d.title} value={d.title}>{d.title} ({d.department})</option>)}
                </Select>
              </Field>
              <Field label="Signature serial" htmlFor="u-sig"><Input id="u-sig" value={editForm.signatureSerialNo} onChange={(e) => setEditForm({ ...editForm, signatureSerialNo: e.target.value })} /></Field>
              <Field label="Joining date" htmlFor="u-joining"><Input id="u-joining" type="date" value={editForm.joiningDate} onChange={(e) => setEditForm({ ...editForm, joiningDate: e.target.value })} /></Field>
              <Field label="Role" htmlFor="u-roles" hint={canManageRoles ? "Select a role" : "Requires tenant.role.manage"}>
                <Select
                  id="u-roles"
                  value={editForm.roleCodes[0] ?? ""}
                  disabled={!canManageRoles}
                  onChange={(e) => setEditForm({ ...editForm, roleCodes: e.target.value ? [e.target.value] : [] })}
                >
                  <option value="">Keep current roles</option>
                  {catalog?.roles.map((r) => <option key={r.code} value={r.code}>{r.code} ? {r.name}</option>)}
                </Select>
              </Field>
              <Field label="Status" htmlFor="u-status" hint="Suspend/terminate revokes active sessions">
                <Select id="u-status" value={editForm.status} onChange={(e) => setEditForm({ ...editForm, status: e.target.value })}>
                  <option value="ACTIVE">Active</option>
                  <option value="INVITED">Invited</option>
                  <option value="SUSPENDED">Suspended</option>
                  <option value="TERMINATED">Terminated</option>
                </Select>
              </Field>
            </div>
            <div className="mt-5 flex items-center justify-end gap-2 border-t border-line pt-4">
              <Button variant="secondary" type="button" onClick={() => setEditTarget(null)}>Cancel</Button>
              <Button type="submit" disabled={saving}>{saving ? "Saving?" : "Save changes"}</Button>
            </div>
          </form>
        </Modal>
      ) : null}

      {transferTarget ? (
        <Modal title={`Transfer employee · ${transferTarget.fullName}`} onClose={() => setTransferTarget(null)}>
          {formError ? <Alert tone="danger" title="Transfer failed"><pre className="whitespace-pre-wrap font-mono text-xs">{formError}</pre></Alert> : null}
          <form onSubmit={submitTransfer} className="mt-4 space-y-4">
            <p className="text-xs text-muted">Current branch: <strong className="text-ink">{transferTarget.branchName ?? "Unassigned"}</strong>. Transfer updates employee and role branch assignment, records a transfer record, and revokes active sessions.</p>
            <Field label="Destination branch" htmlFor="t-branch">
              <Select id="t-branch" required value={transferBranchId} onChange={(e) => setTransferBranchId(e.target.value)}>
                <option value="">Select branch…</option>
                {branches.filter((b) => b.id !== transferTarget.branchId).map((b) => <option key={b.id} value={b.id}>{b.branchCode} · {b.name} ({b.city})</option>)}
              </Select>
            </Field>
            <Field label="Reason" htmlFor="t-reason">
              <Input id="t-reason" required minLength={3} value={transferReason} onChange={(e) => setTransferReason(e.target.value)} placeholder="Operational requirement" />
            </Field>
            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setTransferTarget(null)}>Cancel</Button>
              <Button type="submit" disabled={saving}>{saving ? "Transferring…" : "Confirm transfer"}</Button>
            </div>
          </form>
        </Modal>
      ) : null}

      {promoteTarget ? (
        <Modal title={`Promote employee · ${promoteTarget.fullName}`} onClose={() => setPromoteTarget(null)}>
          {formError ? <Alert tone="danger" title="Promotion failed"><pre className="whitespace-pre-wrap font-mono text-xs">{formError}</pre></Alert> : null}
          <form onSubmit={submitPromotion} className="mt-4 space-y-4">
            <p className="text-xs text-muted">Current designation: <strong className="text-ink">{promoteTarget.designation ?? "—"}</strong> · Role: <strong className="text-ink">{promoteTarget.roleCodes.join(", ") || "—"}</strong></p>
            <Field label="New designation" htmlFor="p-desig">
              <Select id="p-desig" required value={promoteDesignation} onChange={(e) => setPromoteDesignation(e.target.value)}>
                {catalog?.designations.map((d) => <option key={d.title} value={d.title}>{d.title} ({d.department}, level {d.level})</option>)}
              </Select>
            </Field>
            <Field label="New role" htmlFor="p-role">
              <Select id="p-role" required value={promoteRoleCode} onChange={(e) => setPromoteRoleCode(e.target.value)}>
                {catalog?.roles.map((r) => <option key={r.code} value={r.code}>{r.code} · {r.name}</option>)}
              </Select>
            </Field>
            <Field label="Reason (optional)" htmlFor="p-reason">
              <Input id="p-reason" value={promoteReason} onChange={(e) => setPromoteReason(e.target.value)} placeholder="Annual review" />
            </Field>
            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setPromoteTarget(null)}>Cancel</Button>
              <Button type="submit" disabled={saving}>{saving ? "Promoting…" : "Confirm promotion"}</Button>
            </div>
          </form>
        </Modal>
      ) : null}

      {details ? (
        <Modal title={`Employee profile · ${details.employee.fullName}`} onClose={() => setDetails(null)} wide>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <ProfileItem label="Employee no" value={details.employee.employeeNo} />
            <ProfileItem label="Status" value={<StatusBadge status={details.employee.status} />} />
            <ProfileItem label="Branch" value={details.employee.branchName ?? "Unassigned"} />
            <ProfileItem label="Roles" value={details.employee.roleCodes.join(", ") || "—"} />
            <ProfileItem label="Department" value={details.employee.department ?? "—"} />
            <ProfileItem label="Designation" value={details.employee.designation ?? "—"} />
            <ProfileItem label="Signature serial" value={details.employee.signatureSerialNo ?? "—"} />
            <ProfileItem label="Joining date" value={formatShortDate(details.employee.joiningDate)} />
            <ProfileItem label="Mobile" value={details.employee.mobile ?? "—"} />
            <ProfileItem label="Email" value={details.employee.email} />
            <ProfileItem label="Active sessions" value={String(details.loginHistory.filter((s) => !s.revokedAt).length)} />
            <ProfileItem label="Effective permissions" value={String(details.permissions.length)} />
          </div>
          <div className="mt-5 grid gap-4 lg:grid-cols-2">
            <div className="rounded-xl border border-line p-4">
              <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted"><ShieldCheck className="size-3.5" /> Effective permissions ({details.permissions.length})</h3>
              <div className="mt-2 flex max-h-40 flex-wrap gap-1 overflow-y-auto">
                {details.permissions.length === 0 ? <p className="text-xs text-muted">No permissions assigned.</p> : (
                  details.permissions.map((p) => <span key={p} className="rounded-md bg-surface2 px-2 py-0.5 font-mono text-[10px] text-ink">{p}</span>)
                )}
              </div>
            </div>
            <div className="rounded-xl border border-line p-4">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-muted">Login / session history</h3>
              {details.loginHistory.length === 0 ? <p className="mt-2 text-xs text-muted">No sessions recorded.</p> : (
                <ul className="mt-2 max-h-40 space-y-1.5 overflow-y-auto text-xs">
                  {details.loginHistory.map((s) => (
                    <li key={s.id} className="flex justify-between gap-2 border-b border-line/60 pb-1 last:border-0">
                      <span>{s.portal} · {s.deviceLabel ?? "Device"}</span>
                      <span className="text-muted">{s.revokedAt ? `Revoked ${formatDateTime(s.revokedAt)}` : `Issued ${formatDateTime(s.issuedAt)}`}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div className="rounded-xl border border-line p-4">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-muted">Transfer history ({details.transfers.length})</h3>
              {details.transfers.length === 0 ? <p className="mt-2 text-xs text-muted">No transfers recorded.</p> : (
                <ul className="mt-2 max-h-40 space-y-1.5 overflow-y-auto text-xs">
                  {details.transfers.map((t) => (
                    <li key={t.transfer_id} className="border-b border-line/60 pb-1 last:border-0">
                      <p className="font-semibold text-ink">{t.from_branch ?? "—"} → {t.to_branch ?? "—"} <StatusBadge status={t.status} /></p>
                      <p className="text-muted">{t.reason} · {formatDateTime(t.created_at)}</p>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div className="rounded-xl border border-line p-4">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-muted">Promotion history ({details.promotions.length})</h3>
              {details.promotions.length === 0 ? <p className="mt-2 text-xs text-muted">No promotions recorded.</p> : (
                <ul className="mt-2 max-h-40 space-y-1.5 overflow-y-auto text-xs">
                  {details.promotions.map((p) => (
                    <li key={p.promotion_id} className="border-b border-line/60 pb-1 last:border-0">
                      <p className="font-semibold text-ink">{p.from_designation ?? "—"} → {p.to_designation} ({p.to_role_code}) <StatusBadge status={p.status} /></p>
                      <p className="text-muted">{formatDateTime(p.created_at)}</p>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div className="rounded-xl border border-line p-4 lg:col-span-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-muted">Audit activity ({details.activity.length})</h3>
              {details.activity.length === 0 ? <p className="mt-2 text-xs text-muted">No audit events.</p> : (
                <ul className="mt-2 max-h-40 space-y-1.5 overflow-y-auto text-xs">
                  {details.activity.map((a) => (
                    <li key={a.id} className="flex justify-between gap-2 border-b border-line/60 pb-1 last:border-0">
                      <span>{a.action.replaceAll(".", " · ")}</span>
                      <span className="text-muted">{formatDateTime(a.createdAt)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </Modal>
      ) : null}

      <Dialog
        open={Boolean(deleteTarget)}
        onClose={() => {
          if (!deleting) setDeleteTarget(null);
        }}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle sx={{ fontWeight: 700, fontSize: 18 }}>
          Delete employee account?
        </DialogTitle>
        <DialogContent>
          {deleteError ? (
            <MuiAlert severity="error" sx={{ mb: 2, borderRadius: 2 }}>
              {deleteError}
            </MuiAlert>
          ) : null}
          <DialogContentText sx={{ fontSize: 14, lineHeight: 1.6 }}>
            This will permanently remove <strong>{deleteTarget?.fullName}</strong> (
            <span className="font-mono">{deleteTarget?.employeeNo}</span>, {deleteTarget?.email}) from this bank,
            revoke all active sessions, and record an audit event.
          </DialogContentText>
          <DialogContentText sx={{ fontSize: 12, mt: 1.5, color: "text.secondary" }}>
            If this user also holds a customer record, their customer login will remain intact and only the employee profile and roles will be removed.
          </DialogContentText>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5 }}>
          <MuiButton
            onClick={() => setDeleteTarget(null)}
            disabled={deleting}
            variant="outlined"
            color="inherit"
          >
            Cancel
          </MuiButton>
          <MuiButton
            onClick={() => void confirmDeleteEmployee()}
            disabled={deleting}
            variant="contained"
            color="error"
            startIcon={deleting ? <CircularProgress size={16} color="inherit" /> : undefined}
          >
            {deleting ? "Deleting…" : "Delete employee"}
          </MuiButton>
        </DialogActions>
      </Dialog>
    </div>
  );
}

function ProfileItem({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="rounded-lg border border-line/70 px-3 py-2">
      <p className="text-[10px] font-semibold uppercase tracking-wider text-muted">{label}</p>
      <div className="mt-1 truncate text-sm text-ink">{value}</div>
    </div>
  );
}
