"use client";

<<<<<<< HEAD
import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { RefreshCw } from "lucide-react";
=======
import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { useSearchParams } from "next/navigation";
import {
  CreditCard,
  Eye,
  Landmark,
  Link2,
  Plus,
  RefreshCw,
  Search,
  Wallet,
  X,
} from "lucide-react";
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
>>>>>>> 4fc2fb3e3a9c979f2c2d9540a0f9fb697698b9a6
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/badge";
import { Alert, Skeleton } from "@/components/ui/feedback";
import { Modal } from "@/components/bank-admin/branches-console";
import { apiFetch } from "@/lib/http/client";
import { formatDateTime, formatINR, formatRateBps, formatShortDate } from "@/lib/format";

interface AccountSummary {
  id: string;
  accountNumber: string;
  ifsc: string;
  status: string;
  ledgerBalancePaise: number;
  productName: string | null;
}

interface CustomerRow {
  customer_id: string;
  customer_no: string;
  user_id?: string | null;
  full_name: string;
  customer_type?: string | null;
  status: string;
  email?: string | null;
  mobile?: string | null;
  branch?: string | null;
  branch_ifsc?: string | null;
  primary_branch_id?: string | null;
  account_count?: number;
  total_balance_paise?: string | number;
  accounts?: AccountSummary[];
  created_at?: string | null;
}

interface BranchOption {
  id: string;
  branchCode: string;
  name: string;
  ifsc?: string;
}

interface ProductOption {
  id: string;
  code: string;
  productTypeCode: string;
  name: string;
  category: string;
  interestRateBps: number;
  minBalancePaise: number;
}

interface CustomerDetails {
  customer: {
    id: string;
    customerNo: string;
    userId: string | null;
    fullName: string;
    customerType: string;
    status: string;
    email: string | null;
    mobile: string | null;
    userStatus: string | null;
    branchId: string | null;
    branchName: string | null;
    branchCode: string | null;
    branchIfsc: string | null;
    hasCredentials: boolean;
    createdAt: string | null;
  };
  accounts: Array<{
    id: string;
    accountNumber: string;
    ifsc: string;
    currency: string;
    ledgerBalancePaise: number;
    holdBalancePaise: number;
    status: string;
    openedAt: string | null;
    productId: string | null;
    productCode: string | null;
    productName: string | null;
    productCategory: string | null;
    branchName: string | null;
    branchCode: string | null;
  }>;
  deposits: Array<{
    id: string;
    type: string;
    certificateNo: string;
    principalPaise: number;
    tenureMonths: number;
    interestRateBps: number;
    maturityDate: string | null;
    maturityAmountPaise: number;
    status: string;
  }>;
  loans: Array<{
    id: string;
    loanNo: string;
    productName: string;
    principalPaise: number;
    outstandingPaise: number;
    interestRateBps: number;
    emiPaise: number;
    status: string;
    nextDueDate: string | null;
  }>;
  cards: Array<{
    id: string;
    type: string;
    maskedNumber: string;
    network: string;
    status: string;
  }>;
  activity: Array<{
    id: string;
    action: string;
    entityType: string | null;
    entityId: string | null;
    createdAt: string | null;
  }>;
  products: ProductOption[];
}

export function CustomersConsole({ permissions = [] }: { permissions?: string[] }) {
  const searchParams = useSearchParams();
  const canCreate = permissions.includes("tenant.customer.create");
  const canOpenAccount = permissions.includes("tenant.account.create");

  const [customers, setCustomers] = useState<CustomerRow[]>([]);
  const [branches, setBranches] = useState<BranchOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [page, setPage] = useState(1);

  const [createOpen, setCreateOpen] = useState(
    () => searchParams.get("action") === "create" && canCreate,
  );
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [mobile, setMobile] = useState("");
  const [customerType, setCustomerType] = useState<"INDIVIDUAL" | "BUSINESS" | "JOINT" | "MINOR">("INDIVIDUAL");
  const [branchId, setBranchId] = useState("");
  const [password, setPassword] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [details, setDetails] = useState<CustomerDetails | null>(null);
  const [detailsLoading, setDetailsLoading] = useState(false);

  const [openAcctTarget, setOpenAcctTarget] = useState<{
    id: string;
    customerNo: string;
    fullName: string;
    primaryBranchId: string | null;
  } | null>(null);
  const [products, setProducts] = useState<ProductOption[]>([]);
  const [acctProductId, setAcctProductId] = useState("");
  const [acctBranchId, setAcctBranchId] = useState("");
  const [acctError, setAcctError] = useState<string | null>(null);
  const [acctLoading, setAcctLoading] = useState(false);
  const [acctSaving, setAcctSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [custRes, branchRes] = await Promise.all([
        apiFetch<{ items: CustomerRow[] }>("/api/branch/customers?limit=200"),
        apiFetch<{ items: BranchOption[] }>("/api/v1/bank-admin/branches?limit=100").catch(() => ({ items: [] })),
      ]);
      setCustomers(custRes.items ?? []);
      setBranches(branchRes.items ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load customers from PostgreSQL.");
      setCustomers([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    queueMicrotask(() => {
      void load();
    });
  }, [load]);

  const filtered = useMemo(
    () =>
      customers.filter((c) => {
        if (statusFilter && c.status !== statusFilter) return false;
        if (typeFilter && (c.customer_type ?? "INDIVIDUAL") !== typeFilter) return false;
        if (!query) return true;
        const accountNumbers = (c.accounts ?? []).map((a) => a.accountNumber).join(" ");
        return `${c.full_name} ${c.customer_no} ${c.email ?? ""} ${c.mobile ?? ""} ${c.branch ?? ""} ${c.branch_ifsc ?? ""} ${accountNumbers}`
          .toLowerCase()
          .includes(query.toLowerCase());
      }),
    [customers, query, statusFilter, typeFilter],
  );

  const pageSize = 12;
  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const visible = filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  const openDetails = async (customerId: string) => {
    setError(null);
    setDetailsLoading(true);
    try {
      const data = await apiFetch<CustomerDetails>(`/api/v1/bank-admin/customers/${customerId}`);
      setDetails(data);
      setProducts(data.products ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load customer details.");
    } finally {
      setDetailsLoading(false);
    }
  };

  const startOpenAccount = async (target: {
    id: string;
    customerNo: string;
    fullName: string;
    primaryBranchId: string | null;
  }) => {
    setOpenAcctTarget(target);
    setAcctError(null);
    setAcctBranchId(target.primaryBranchId ?? branches[0]?.id ?? "");
    setAcctLoading(true);
    try {
      const data = await apiFetch<CustomerDetails>(`/api/v1/bank-admin/customers/${target.id}`);
      const list = data.products ?? [];
      setProducts(list);
      setAcctProductId(list[0]?.id ?? "");
    } catch (err) {
      setAcctError(err instanceof Error ? err.message : "Unable to load deposit products.");
    } finally {
      setAcctLoading(false);
    }
  };

  const handleOpenAccount = async (e: FormEvent) => {
    e.preventDefault();
    if (!openAcctTarget) return;
    setAcctError(null);
    setAcctSaving(true);
    try {
      const payload: { productId: string; branchId?: string } = { productId: acctProductId };
      if (acctBranchId) payload.branchId = acctBranchId;
      const res = await apiFetch<{
        account: { accountNumber: string; ifsc: string; productName: string };
      }>(`/api/v1/bank-admin/customers/${openAcctTarget.id}/accounts`, {
        method: "POST",
        body: JSON.stringify(payload),
      });
      const openedId = openAcctTarget.id;
      const openedName = openAcctTarget.fullName;
      setOpenAcctTarget(null);
      setNotice(
        `Opened account ${res.account.accountNumber} (${res.account.productName}, ${res.account.ifsc}) linked to existing customer ${openedName} — no duplicate user created.`,
      );
      await load();
      if (details?.customer.id === openedId) {
        await openDetails(openedId);
      }
    } catch (err) {
      setAcctError(err instanceof Error ? err.message : "Unable to open linked account.");
    } finally {
      setAcctSaving(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setNotice(null);
    setSaving(true);
    try {
      const payload: Record<string, unknown> = {
        fullName: fullName.trim(),
        email: email.trim(),
        customerType,
        password,
      };
      if (mobile.trim()) payload.mobile = mobile.trim();
      if (branchId) payload.branchId = branchId;

      await apiFetch("/api/branch/customers", {
        method: "POST",
        body: JSON.stringify(payload),
      });

      setCreateOpen(false);
      setFullName("");
      setEmail("");
      setMobile("");
      setPassword("");
      setBranchId("");
      setCustomerType("INDIVIDUAL");
      setNotice("Customer profile and login identity created once in banking.users & banking.customers.");
      await load();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Unable to create customer.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      {notice ? <Alert tone="success" title="Saved to PostgreSQL">{notice}</Alert> : null}
      {detailsLoading ? <Alert tone="info" title="Loading customer profile">Fetching linked accounts, deposits, loans, and activity…</Alert> : null}

      <Card>
        <CardHeader
          title="Customer directory"
<<<<<<< HEAD
          action={
            <div className="flex flex-wrap items-center gap-2">
            <input
              className="h-9 w-60 pl-2"
              value={query}
              onChange={(e) => { setQuery(e.target.value); setPage(1); }}
              placeholder="Name, customer no…"
            />
            <select className="h-9 w-44" value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}>
              <option value="">All statuses</option>
              <option value="KYC_PENDING">KYC Pending</option>
              <option value="ACTIVE">Active</option>
            </select>
            <select className="h-9 w-36" value={kycFilter} onChange={(e) => { setKycFilter(e.target.value); setPage(1); }}>
              <option value="">All KYC states</option>
              <option value="KYC_Pending">KYC Pending</option>
              <option value="ACTIVE">Active</option>
            </select>
            <Button size="sm" variant="secondary" onClick={() => void load()} disabled={loading}>
              <RefreshCw className="size-3.5" />
            </Button>
            {canCreate ? (
              <Button size="sm" onClick={handleCreate}>Create customer</Button>
            ) : null}
            </div>
          }
        />
        {loading ? <CardBody>Loading…</CardBody> : (
          <div className="space-y-3">
            {filtered.length === 0 ? (
              <p className="text-sm text-muted">No customers match the current filters.</p>
            ) : (
              <ul className="space-y-1.5 text-sm">
                {visible.map((c) => (
                  <li key={c.customer_id} className="border-b border-line/60 pb-1 last:border-0">
                    <span className="font-semibold text-ink">{c.fullName}</span>
                    <span className="text-muted">{c.customer_no} · {c.branchName ?? "Unassigned"} · {c.status} · {c.createdAt}</span>
                  </li>
                ))}
              </ul>
            )}
            {filtered.length > 10 ? (
              <div className="flex items-center justify-between text-xs text-muted">
                <span>{filtered.length} customers · page {currentPage} of {totalPages}</span>
                <div>
                  <Button size="sm" variant="secondary" disabled={currentPage <= 1} onClick={() => setPage(currentPage - 1)}>Prev</Button>
                  <Button size="sm" variant="secondary" disabled={currentPage >= totalPages} onClick={() => setPage(currentPage + 1)}>Next</Button>
                </div>
=======
          subtitle="One banking.users identity per customer linked to all of their accounts"
          action={
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted" />
                <input
                  className="h-9 w-56 rounded-lg border border-line bg-surface pl-8 pr-3 text-xs text-ink outline-none focus:border-brand"
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Name, CIF, account no, IFSC…"
                />
>>>>>>> 4fc2fb3e3a9c979f2c2d9540a0f9fb697698b9a6
              </div>
              <select
                className="h-9 rounded-lg border border-line bg-surface px-2.5 text-xs text-ink outline-none focus:border-brand"
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setPage(1);
                }}
              >
                <option value="">All statuses</option>
                <option value="KYC_PENDING">KYC Pending</option>
                <option value="ACTIVE">Active</option>
                <option value="SUSPENDED">Suspended</option>
                <option value="CLOSED">Closed</option>
              </select>
              <select
                className="h-9 rounded-lg border border-line bg-surface px-2.5 text-xs text-ink outline-none focus:border-brand"
                value={typeFilter}
                onChange={(e) => {
                  setTypeFilter(e.target.value);
                  setPage(1);
                }}
              >
                <option value="">All types</option>
                <option value="INDIVIDUAL">Individual</option>
                <option value="BUSINESS">Business</option>
                <option value="JOINT">Joint</option>
                <option value="MINOR">Minor</option>
              </select>
              <Button size="sm" variant="secondary" onClick={() => void load()} disabled={loading}>
                <RefreshCw className={`size-3.5 ${loading ? "animate-spin" : ""}`} />
                Refresh
              </Button>
              {canCreate ? (
                <Button
                  size="sm"
                  onClick={() => {
                    setFormError(null);
                    setCreateOpen(true);
                  }}
                >
                  <Plus className="size-3.5" /> Create customer
                </Button>
              ) : null}
            </div>
          }
        />
        <CardBody>
          {loading ? (
            <div className="space-y-2.5">
              {Array.from({ length: 5 }).map((_, i) => (
                <Skeleton key={i} className="h-11 w-full" />
              ))}
            </div>
          ) : error ? (
            <Alert tone="danger" title="Unable to load customers">
              <pre className="whitespace-pre-wrap font-mono text-xs">{error}</pre>
              <Button size="sm" variant="secondary" className="mt-3" onClick={() => void load()}>
                <RefreshCw className="size-3.5" /> Retry
              </Button>
            </Alert>
          ) : filtered.length === 0 ? (
            <div className="rounded-xl border border-dashed border-line py-10 text-center">
              <p className="text-sm font-semibold text-ink">No customers found</p>
              <p className="mt-1 text-xs text-muted">
                {customers.length === 0
                  ? "No customer records exist in PostgreSQL yet."
                  : "No customer records match the current search or filters."}
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[900px] text-left text-xs">
                  <thead>
                    <tr className="border-b border-line text-[11px] font-semibold uppercase tracking-wider text-muted">
                      <th className="px-3 py-2.5">Customer</th>
                      <th className="px-3 py-2.5">Contact</th>
                      <th className="px-3 py-2.5">Branch / IFSC</th>
                      <th className="px-3 py-2.5">Linked accounts</th>
                      <th className="px-3 py-2.5">Total balance</th>
                      <th className="px-3 py-2.5">Status</th>
                      <th className="px-3 py-2.5">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line/60">
                    {visible.map((c) => {
                      const accts = Array.isArray(c.accounts) ? c.accounts : [];
                      const count = Number(c.account_count ?? accts.length);
                      const totalPaise = Number(c.total_balance_paise ?? 0);
                      return (
                        <tr key={c.customer_id} className="hover:bg-surface2/60">
                          <td className="px-3 py-2.5">
                            <p className="font-semibold text-ink">{c.full_name}</p>
                            <p className="font-mono text-[11px] text-muted">
                              {c.customer_no} · {c.customer_type ?? "INDIVIDUAL"}
                            </p>
                          </td>
                          <td className="px-3 py-2.5 text-muted">
                            <div>{c.email ?? "—"}</div>
                            {c.mobile ? <div className="text-[11px]">{c.mobile}</div> : null}
                          </td>
                          <td className="px-3 py-2.5 text-muted">
                            <div>{c.branch ?? "Unassigned"}</div>
                            {c.branch_ifsc ? <div className="font-mono text-[11px]">{c.branch_ifsc}</div> : null}
                          </td>
                          <td className="px-3 py-2.5">
                            {count === 0 ? (
                              <span className="text-muted">No accounts yet</span>
                            ) : (
                              <div className="space-y-1">
                                <span className="inline-flex items-center gap-1 rounded-md bg-brand/10 px-2 py-0.5 text-[11px] font-semibold text-brand">
                                  <Link2 className="size-3" /> {count} {count === 1 ? "account" : "accounts"}
                                </span>
                                <div className="font-mono text-[10px] text-muted">
                                  {accts[0]?.accountNumber}
                                  {count > 1 ? ` +${count - 1} more` : ""}
                                </div>
                              </div>
                            )}
                          </td>
                          <td className="px-3 py-2.5 font-mono font-semibold text-ink">
                            {formatINR(totalPaise)}
                          </td>
                          <td className="px-3 py-2.5">
                            <StatusBadge status={c.status} />
                          </td>
                          <td className="px-3 py-2.5">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <Button size="sm" variant="ghost" onClick={() => void openDetails(c.customer_id)}>
                                <Eye className="size-3.5" /> Details
                              </Button>
                              {canOpenAccount ? (
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() =>
                                    void startOpenAccount({
                                      id: c.customer_id,
                                      customerNo: c.customer_no,
                                      fullName: c.full_name,
                                      primaryBranchId: c.primary_branch_id ?? null,
                                    })
                                  }
                                >
                                  <Plus className="size-3.5" /> Open account
                                </Button>
                              ) : null}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {filtered.length > pageSize ? (
                <div className="flex items-center justify-between text-xs text-muted">
                  <span>
                    Showing {(currentPage - 1) * pageSize + 1}–{Math.min(currentPage * pageSize, filtered.length)} of{" "}
                    {filtered.length} customers
                  </span>
                  <div className="flex items-center gap-2">
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={currentPage <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                    >
                      Prev
                    </Button>
                    <span>
                      Page {currentPage} / {totalPages}
                    </span>
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={currentPage >= totalPages}
                      onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    >
                      Next
                    </Button>
                  </div>
                </div>
              ) : null}
            </div>
          )}
        </CardBody>
      </Card>

      {details ? (
        <Modal
          title={`Customer profile · ${details.customer.fullName}`}
          onClose={() => setDetails(null)}
          wide
        >
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <ProfileItem label="Customer no (CIF)" value={<span className="font-mono">{details.customer.customerNo}</span>} />
            <ProfileItem label="Status" value={<StatusBadge status={details.customer.status} />} />
            <ProfileItem label="Type" value={details.customer.customerType} />
            <ProfileItem
              label="Primary branch"
              value={details.customer.branchName ? `${details.customer.branchName} (${details.customer.branchIfsc ?? "—"})` : "Unassigned"}
            />
            <ProfileItem label="Email" value={details.customer.email ?? "—"} />
            <ProfileItem label="Mobile" value={details.customer.mobile ?? "—"} />
            <ProfileItem
              label="Login identity"
              value={details.customer.hasCredentials ? `Active (${details.customer.userStatus ?? "ACTIVE"})` : "Not configured"}
            />
            <ProfileItem label="Created" value={formatShortDate(details.customer.createdAt)} />
          </div>

          <div className="mt-3 rounded-lg border border-line/70 bg-surface2/50 px-3 py-2 text-[11px] text-muted">
            Single-identity relation:{" "}
            <span className="font-mono text-ink">banking.users.user_id</span>{" "}
            (<span className="font-mono">{details.customer.userId ?? "—"}</span>) →{" "}
            <span className="font-mono text-ink">banking.customers.customer_id</span>{" "}
            (<span className="font-mono">{details.customer.id}</span>) →{" "}
            <span className="font-semibold text-ink">{details.accounts.length}</span> linked{" "}
            <span className="font-mono text-ink">public.bank_accounts</span> row(s)
          </div>

          <div className="mt-5 rounded-xl border border-line p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted">
                <Wallet className="size-3.5" /> Linked bank accounts ({details.accounts.length})
              </h3>
              {canOpenAccount ? (
                <Button
                  size="sm"
                  onClick={() =>
                    void startOpenAccount({
                      id: details.customer.id,
                      customerNo: details.customer.customerNo,
                      fullName: details.customer.fullName,
                      primaryBranchId: details.customer.branchId,
                    })
                  }
                >
                  <Plus className="size-3.5" /> Open additional account
                </Button>
              ) : null}
            </div>
<<<<<<< HEAD
            <div className="p-5">
              <form className="mt-4 grid gap-2 sm:grid-cols-2">
                <input
                  required
                  className="h-9 w-full rounded-xl border border-line bg-surface px-3.5 text-sm text-ink"
                  placeholder="Full name"
                  onChange={(e) => {/* state management simplified */}}
                />
                <input
                  type="email"
                  className="h-9 w-full rounded-xl border border-line bg-surface px-3.5 text-sm text-ink"
                  placeholder="Email"
                  onChange={(e) => {/* state management simplified */}}
                />
                <select className="h-9 w-full rounded-xl border border-line bg-surface px-3.5 text-sm text-ink">
                  <option value="">Current session branch</option>
                  {branches.map((b) => (
                    <option key={b.id} value={b.id}>{b.branchCode} · {b.name}</option>
=======
            {details.accounts.length === 0 ? (
              <p className="mt-3 text-xs text-muted">No bank accounts linked to this customer yet.</p>
            ) : (
              <div className="mt-3 overflow-x-auto">
                <table className="w-full min-w-[600px] text-left text-xs">
                  <thead>
                    <tr className="border-b border-line text-[10px] font-semibold uppercase tracking-wider text-muted">
                      <th className="py-2 pr-3">Account No</th>
                      <th className="py-2 pr-3">Product</th>
                      <th className="py-2 pr-3">Branch / IFSC</th>
                      <th className="py-2 pr-3">Balance</th>
                      <th className="py-2 pr-3">Status</th>
                      <th className="py-2 text-right">Opened</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line/60">
                    {details.accounts.map((a) => (
                      <tr key={a.id}>
                        <td className="py-2 pr-3 font-mono font-semibold text-ink">{a.accountNumber}</td>
                        <td className="py-2 pr-3 text-ink">{a.productName ?? a.productCode ?? "—"}</td>
                        <td className="py-2 pr-3 text-muted">
                          {a.branchName ?? "—"} · <span className="font-mono">{a.ifsc}</span>
                        </td>
                        <td className="py-2 pr-3 font-mono font-semibold text-ink">
                          {formatINR(a.ledgerBalancePaise)}
                        </td>
                        <td className="py-2 pr-3">
                          <StatusBadge status={a.status} />
                        </td>
                        <td className="py-2 text-right text-muted">{formatShortDate(a.openedAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="mt-4 grid gap-4 lg:grid-cols-2">
            <div className="rounded-xl border border-line p-4">
              <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted">
                <Landmark className="size-3.5" /> Deposits ({details.deposits.length})
              </h3>
              {details.deposits.length === 0 ? (
                <p className="mt-2 text-xs text-muted">No FD/RD deposits.</p>
              ) : (
                <ul className="mt-2 max-h-40 space-y-1.5 overflow-y-auto text-xs">
                  {details.deposits.map((d) => (
                    <li key={d.id} className="flex justify-between gap-2 border-b border-line/60 pb-1 last:border-0">
                      <span>
                        <strong>{d.type}</strong> · {d.certificateNo} ({formatRateBps(d.interestRateBps)})
                      </span>
                      <span className="font-mono text-ink">{formatINR(d.principalPaise)}</span>
                    </li>
>>>>>>> 4fc2fb3e3a9c979f2c2d9540a0f9fb697698b9a6
                  ))}
                </ul>
              )}
            </div>
            <div className="rounded-xl border border-line p-4">
              <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted">
                <CreditCard className="size-3.5" /> Loans ({details.loans.length}) &amp; Cards ({details.cards.length})
              </h3>
              {details.loans.length === 0 && details.cards.length === 0 ? (
                <p className="mt-2 text-xs text-muted">No loans or cards linked.</p>
              ) : (
                <ul className="mt-2 max-h-40 space-y-1.5 overflow-y-auto text-xs">
                  {details.loans.map((l) => (
                    <li key={l.id} className="flex justify-between gap-2 border-b border-line/60 pb-1 last:border-0">
                      <span>
                        {l.loanNo} · {l.productName}
                      </span>
                      <span className="font-mono text-ink">{formatINR(l.outstandingPaise)}</span>
                    </li>
                  ))}
                  {details.cards.map((card) => (
                    <li key={card.id} className="flex justify-between gap-2 border-b border-line/60 pb-1 last:border-0">
                      <span>
                        {card.network} {card.type} · <span className="font-mono">{card.maskedNumber}</span>
                      </span>
                      <StatusBadge status={card.status} />
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div className="rounded-xl border border-line p-4 lg:col-span-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-muted">
                Audit activity ({details.activity.length})
              </h3>
              {details.activity.length === 0 ? (
                <p className="mt-2 text-xs text-muted">No audit events recorded.</p>
              ) : (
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
        open={Boolean(openAcctTarget)}
        onClose={() => {
          if (!acctSaving) setOpenAcctTarget(null);
        }}
        maxWidth="xs"
        fullWidth
      >
        <form onSubmit={(e) => void handleOpenAccount(e)}>
          <DialogTitle sx={{ fontWeight: 700, fontSize: 18 }}>
            Open linked bank account
          </DialogTitle>
          <DialogContent>
            <Stack spacing={2.5} sx={{ mt: 0.5 }}>
              <MuiAlert severity="info" variant="outlined" sx={{ borderRadius: 2, fontSize: 12 }}>
                Links a new account directly to existing customer <strong>{openAcctTarget?.fullName}</strong> (
                <span className="font-mono">{openAcctTarget?.customerNo}</span>) without creating a duplicate user row.
              </MuiAlert>

              {acctError ? (
                <MuiAlert severity="error" sx={{ borderRadius: 2 }}>
                  {acctError}
                </MuiAlert>
              ) : null}

              {acctLoading ? (
                <div className="flex items-center justify-center py-6">
                  <CircularProgress size={24} />
                </div>
              ) : products.length === 0 ? (
                <MuiAlert severity="warning" sx={{ borderRadius: 2 }}>
                  No active deposit products are configured for this bank yet.
                </MuiAlert>
              ) : (
                <>
                  <TextField
                    select
                    fullWidth
                    required
                    label="Deposit product"
                    value={acctProductId}
                    onChange={(e) => setAcctProductId(e.target.value)}
                  >
                    {products.map((p) => (
                      <MenuItem key={p.id} value={p.id}>
                        {p.name} ({p.productTypeCode}) — {formatRateBps(p.interestRateBps)}
                      </MenuItem>
                    ))}
                  </TextField>

                  <TextField
                    select
                    fullWidth
                    label="Home branch"
                    value={acctBranchId}
                    onChange={(e) => setAcctBranchId(e.target.value)}
                  >
                    {branches.map((b) => (
                      <MenuItem key={b.id} value={b.id}>
                        {b.branchCode} · {b.name}
                      </MenuItem>
                    ))}
                  </TextField>
                </>
              )}
            </Stack>
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 2.5 }}>
            <MuiButton onClick={() => setOpenAcctTarget(null)} disabled={acctSaving} color="inherit" variant="outlined">
              Cancel
            </MuiButton>
            <MuiButton
              type="submit"
              variant="contained"
              disabled={acctSaving || acctLoading || products.length === 0 || !acctProductId}
              startIcon={acctSaving ? <CircularProgress size={16} color="inherit" /> : undefined}
            >
              {acctSaving ? "Opening…" : "Open account"}
            </MuiButton>
          </DialogActions>
        </form>
      </Dialog>

      {createOpen ? (
        <div className="fixed inset-0 z-[1200] flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-[1px]">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="create-customer-title"
            className="w-full max-w-lg rounded-2xl border border-line bg-surface shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-line px-5 py-4">
              <div>
                <h2 id="create-customer-title" className="text-sm font-semibold text-ink">
                  Create customer
                </h2>
                <p className="text-[11px] text-muted">
                  Creates one banking.users login record linked to banking.customers (add multiple accounts afterwards)
                </p>
              </div>
              <Button size="sm" variant="ghost" onClick={() => setCreateOpen(false)} aria-label="Close">
                <X className="size-4" />
              </Button>
            </div>
            <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4 p-5">
              {formError ? (
                <Alert tone="danger" title="Validation error">
                  <pre className="whitespace-pre-wrap font-mono text-xs">{formError}</pre>
                </Alert>
              ) : null}
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="space-y-1 text-xs">
                  <span className="font-medium text-ink">Full name</span>
                  <input
                    required
                    minLength={2}
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="h-9 w-full rounded-lg border border-line bg-surface px-3 text-sm text-ink outline-none focus:border-brand"
                    placeholder="e.g. Rohan Deshmukh"
                  />
                </label>
                <label className="space-y-1 text-xs">
                  <span className="font-medium text-ink">Email</span>
                  <input
                    required
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="h-9 w-full rounded-lg border border-line bg-surface px-3 text-sm text-ink outline-none focus:border-brand"
                    placeholder="customer@example.com"
                  />
                </label>
                <label className="space-y-1 text-xs">
                  <span className="font-medium text-ink">Mobile (optional)</span>
                  <input
                    value={mobile}
                    onChange={(e) => setMobile(e.target.value)}
                    className="h-9 w-full rounded-lg border border-line bg-surface px-3 text-sm text-ink outline-none focus:border-brand"
                    placeholder="9876543210"
                  />
                </label>
                <label className="space-y-1 text-xs">
                  <span className="font-medium text-ink">Customer type</span>
                  <select
                    value={customerType}
                    onChange={(e) =>
                      setCustomerType(e.target.value as "INDIVIDUAL" | "BUSINESS" | "JOINT" | "MINOR")
                    }
                    className="h-9 w-full rounded-lg border border-line bg-surface px-3 text-sm text-ink outline-none focus:border-brand"
                  >
                    <option value="INDIVIDUAL">Individual</option>
                    <option value="BUSINESS">Business</option>
                    <option value="JOINT">Joint</option>
                    <option value="MINOR">Minor</option>
                  </select>
                </label>
                <label className="space-y-1 text-xs">
                  <span className="font-medium text-ink">Primary branch</span>
                  <select
                    value={branchId}
                    onChange={(e) => setBranchId(e.target.value)}
                    className="h-9 w-full rounded-lg border border-line bg-surface px-3 text-sm text-ink outline-none focus:border-brand"
                  >
                    <option value="">Default / unassigned</option>
                    {branches.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.branchCode} · {b.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="space-y-1 text-xs">
                  <span className="font-medium text-ink">Temporary password</span>
                  <input
                    required
                    type="password"
                    minLength={10}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="h-9 w-full rounded-lg border border-line bg-surface px-3 text-sm text-ink outline-none focus:border-brand"
                    placeholder="Strong password (10+ chars)"
                  />
                </label>
              </div>
              <div className="flex items-center justify-end gap-2 border-t border-line pt-4">
                <Button type="button" variant="secondary" onClick={() => setCreateOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={saving}>
                  {saving ? "Creating…" : "Create customer"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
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
