"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardBody } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/badge";
import { apiFetch } from "@/lib/http/client";
import { formatDateTime } from "@/lib/format";

interface Customer {
  customer_id: string;
  customer_no: string;
  fullName: string;
  customerType: string;
  status: string;
  branchName: string | null;
  createdAt: string;
}

interface BranchOption {
  id: string;
  branchCode: string;
  name: string;
}

export function CustomersConsole({ permissions = [] }: { permissions?: string[] }) {
  const searchParams = useSearchParams();
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [branches, setBranches] = useState<BranchOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [kycFilter, setKycFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage] = useState(1);
  const [createOpen, setCreateOpen] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const canCreate = permissions.includes("tenant.customer.create");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<{ items: Customer[] }>("/api/v1/bank-admin/customers?limit=200");
      setCustomers(res.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load customers.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (searchParams.get("action") === "create" && canCreate) {
      setFormError(null);
      setCreateOpen(true);
    }
  }, [searchParams, canCreate]);

  const filtered = useMemo(
    () =>
      customers.filter(
        (c) =>
          (!statusFilter || c.status === statusFilter) &&
          (!kycFilter || c.status === kycFilter) &&
          (!query ||
            `${c.fullName} ${c.customer_no} ${c.branchName ?? ""}`.toLowerCase().includes(query.toLowerCase())),
      ),
    [customers, query, statusFilter, kycFilter],
  );
  const totalPages = Math.max(1, Math.ceil(filtered.length / 10));
  const currentPage = Math.min(page, totalPages);
  const visible = filtered.slice((currentPage - 1) * 10, currentPage * 10);

  const handleCreate = () => {
    setCreateOpen(true);
  };

  return (
    <div className="space-y-5">
      {error ? (
        <div className="alert tone-danger">
          <pre className="whitespace-pre-wrap font-mono text-xs">{error}</pre>
        </div>
      ) : null}
      {notice ? <div className="alert tone-success">Saved to PostgreSQL</div> : null}

      <Card>
        <CardHeader
          title="Customer directory"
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
              </div>
            ) : null}
          </div>
        )}
      </Card>

      {createOpen ? (
        <div className="fixed inset-0 z-[1200] bg-[0x081a32]/55 p-4 sm:p-8">
          <div role="dialog" aria-modal="true" className="panel w-full max-w-md my-4 bg-surface shadow-2xl">
            <div className="flex items-center justify-between border-b border-line px-5 py-4">
              <h2 className="text-[15px] font-semibold text-ink">Create customer</h2>
              <Button size="sm" variant="ghost" onClick={() => setCreateOpen(false)} aria-label="Close">✕</Button>
            </div>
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
                  ))}
                </select>
                <Button type="submit" disabled={saving}>{saving ? "Creating…" : "Create customer"}</Button>
                <Button variant="secondary" onClick={() => setCreateOpen(false)}>Cancel</Button>
              </form>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
