"use client";

import { useMemo, useState } from "react";
import { RefreshCw, Search, Users } from "lucide-react";
import { usePortalData } from "@/components/banking/portal-data-hook";
import { PortalEmptyState, PortalErrorState, PortalLoadingSkeleton } from "@/components/ui/portal-data-state";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/badge";
import { formatDateTime } from "@/lib/format";

interface BranchCustomer {
  customer_id: string;
  customer_no: string;
  full_name: string;
  customer_type?: string | null;
  status: string;
  email?: string | null;
  mobile?: string | null;
  branch?: string | null;
  branch_ifsc?: string | null;
  created_at?: string | null;
}

export function BranchCustomersConsole() {
  const { data, loading, refreshing, error, refresh } = usePortalData<{ items: BranchCustomer[] }>(
    "/api/branch/customers?limit=100",
  );
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("");

  const filtered = useMemo(
    () =>
      (data?.items ?? []).filter((c) => {
        if (statusFilter && c.status !== statusFilter) return false;
        if (!query) return true;
        return `${c.full_name} ${c.customer_no} ${c.email ?? ""} ${c.branch_ifsc ?? ""}`
          .toLowerCase()
          .includes(query.toLowerCase());
      }),
    [data, query, statusFilter],
  );

  if (loading && !data) return <PortalLoadingSkeleton cards={0} rows={6} />;
  if (error) return <PortalErrorState error={error} onRetry={() => void refresh()} />;

  return (
    <Card>
      <CardHeader
        title="Branch customers"
        subtitle="Server-scoped strictly to your assigned branch"
        action={
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="CIF, name, email, IFSC…"
                className="h-9 w-56 rounded-lg border border-line bg-surface pl-8 pr-3 text-xs text-ink outline-none focus:border-brand"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="h-9 rounded-lg border border-line bg-surface px-2.5 text-xs text-ink outline-none focus:border-brand"
            >
              <option value="">All statuses</option>
              <option value="KYC_PENDING">KYC Pending</option>
              <option value="ACTIVE">Active</option>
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
            title="No branch customers found"
            description="No customer records mapped to your branch match the current search."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-xs">
              <thead>
                <tr className="border-b border-line text-[11px] font-semibold uppercase tracking-wider text-muted">
                  <th className="px-3 py-2.5">CIF / Customer No</th>
                  <th className="px-3 py-2.5">Customer Name</th>
                  <th className="px-3 py-2.5">Contact</th>
                  <th className="px-3 py-2.5">Branch / IFSC</th>
                  <th className="px-3 py-2.5">Status</th>
                  <th className="px-3 py-2.5 text-right">Onboarded</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line/60">
                {filtered.map((c) => (
                  <tr key={c.customer_id} className="hover:bg-surface2/60">
                    <td className="px-3 py-3 font-mono font-semibold text-ink">
                      <span className="inline-flex items-center gap-1.5">
                        <Users className="size-3.5 text-brand" /> {c.customer_no}
                      </span>
                    </td>
                    <td className="px-3 py-3 font-medium text-ink">{c.full_name}</td>
                    <td className="px-3 py-3 text-muted">
                      <div>{c.email ?? "—"}</div>
                      {c.mobile ? <div className="text-[11px]">{c.mobile}</div> : null}
                    </td>
                    <td className="px-3 py-3 text-muted">
                      <div>{c.branch ?? "Assigned Branch"}</div>
                      {c.branch_ifsc ? <div className="font-mono text-[11px]">{c.branch_ifsc}</div> : null}
                    </td>
                    <td className="px-3 py-3"><StatusBadge status={c.status} /></td>
                    <td className="px-3 py-3 text-right text-muted">{c.created_at ? formatDateTime(c.created_at) : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </CardBody>
    </Card>
  );
}
