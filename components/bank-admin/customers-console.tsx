"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Eye, Link2, Plus, RefreshCw, Search } from "lucide-react";
import MuiAlert from "@mui/material/Alert";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/badge";
import { Alert, Skeleton } from "@/components/ui/feedback";
import { Modal } from "@/components/bank-admin/branches-console";
import { Customer360View } from "@/components/customers/customer-360-view";
import { CustomerRegistrationWizard } from "@/components/customers/customer-registration-wizard";
import { OpenAccountDialog, type OpenAccountTarget } from "@/components/customers/open-account-dialog";
import type { BranchOption, CustomerRow } from "@/components/customers/types";
import { apiFetch } from "@/lib/http/client";
import { formatINR } from "@/lib/format";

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
  const [detailsCustomerId, setDetailsCustomerId] = useState<string | null>(null);
  const [openAcctTarget, setOpenAcctTarget] = useState<OpenAccountTarget | null>(null);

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

  return (
    <div className="space-y-5">
      {notice ? (
        <MuiAlert severity="success" onClose={() => setNotice(null)} sx={{ borderRadius: 2 }}>
          {notice}
        </MuiAlert>
      ) : null}

      <Card>
        <CardHeader
          title="Customer directory"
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
                <Button size="sm" onClick={() => setCreateOpen(true)}>
                  <Plus className="size-3.5" /> Register customer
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
                            <div className="flex flex-wrap gap-1">
                              <StatusBadge status={c.kyc_status ?? (c.status === "ACTIVE" ? "VERIFIED" : "PENDING")} />
                              <StatusBadge status={c.status} />
                            </div>
                          </td>
                          <td className="px-3 py-2.5">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <Button size="sm" variant="ghost" onClick={() => setDetailsCustomerId(c.customer_id)}>
                                <Eye className="size-3.5" /> 360
                              </Button>
                              {canOpenAccount ? (
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() =>
                                    setOpenAcctTarget({
                                      id: c.customer_id,
                                      customerNo: c.customer_no,
                                      fullName: c.full_name,
                                      kycStatus: c.kyc_status,
                                      status: c.status,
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

      {detailsCustomerId ? (
        <Modal
          title="Customer 360 profile"
          onClose={() => setDetailsCustomerId(null)}
          wide
        >
          <Customer360View
            customerId={detailsCustomerId}
            mode="BANK_ADMIN"
            permissions={permissions}
            branches={branches}
            onMutated={() => void load()}
          />
        </Modal>
      ) : null}

      <OpenAccountDialog
        target={openAcctTarget}
        mode="BANK_ADMIN"
        branches={branches}
        onClose={() => setOpenAcctTarget(null)}
        onSuccess={(res) => {
          setOpenAcctTarget(null);
          setNotice(
            res.status === "PENDING_APPROVAL"
              ? `Account ${res.accountNumber} (${res.productName}, ${res.ifsc}) submitted for checker approval.`
              : `Opened account ${res.accountNumber} (${res.productName}, ${res.ifsc}) linked to existing customer — no duplicate user created.`,
          );
          void load();
        }}
      />

      {createOpen ? (
        <Modal
          title="Register customer"
          onClose={() => setCreateOpen(false)}
          wide
        >
          <CustomerRegistrationWizard
            mode="BANK_ADMIN"
            onCreated={(created) => {
              setNotice(`Customer ${created.fullName} (${created.customerNo}) registered in PostgreSQL.`);
              void load();
            }}
          />
        </Modal>
      ) : null}
    </div>
  );
}
