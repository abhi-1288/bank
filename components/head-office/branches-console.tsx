"use client";

import { useMemo, useState } from "react";
import { Building2, RefreshCw, Search } from "lucide-react";
import { usePortalData } from "@/components/banking/portal-data-hook";
import { PortalEmptyState, PortalErrorState, PortalLoadingSkeleton } from "@/components/ui/portal-data-state";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/badge";

interface BranchRow {
  id?: string;
  branch_id?: string;
  branchCode?: string;
  branch_code?: string;
  name: string;
  ifsc: string;
  city?: string | null;
  state?: string | null;
  contactPhone?: string | null;
  managerName?: string | null;
  status: string;
}

export function BranchesConsole() {
  const { data, loading, refreshing, error, refresh } = usePortalData<{ items: BranchRow[] }>(
    "/api/v1/bank-admin/branches?limit=100",
  );
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("");

  const branches = useMemo(
    () =>
      (data?.items ?? []).map((b) => ({
        id: b.id ?? b.branch_id ?? b.ifsc,
        branchCode: b.branchCode ?? b.branch_code ?? "—",
        name: b.name,
        ifsc: b.ifsc,
        city: b.city ?? "—",
        state: b.state ?? "",
        contactPhone: b.contactPhone ?? "—",
        managerName: b.managerName ?? "Unassigned",
        status: b.status,
      })),
    [data],
  );

  const filtered = useMemo(
    () =>
      branches.filter((b) => {
        if (statusFilter && b.status !== statusFilter) return false;
        if (!query) return true;
        return `${b.branchCode} ${b.name} ${b.ifsc} ${b.city}`.toLowerCase().includes(query.toLowerCase());
      }),
    [branches, query, statusFilter],
  );

  if (loading && !data) return <PortalLoadingSkeleton cards={0} rows={6} />;
  if (error) return <PortalErrorState error={error} onRetry={() => void refresh()} />;

  return (
    <Card>
      <CardHeader
        title="Branch directory & IFSC"
        subtitle="Live PostgreSQL branch registry across the bank"
        action={
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Branch, IFSC, city…"
                className="h-9 w-52 rounded-lg border border-line bg-surface pl-8 pr-3 text-xs text-ink outline-none focus:border-brand"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="h-9 rounded-lg border border-line bg-surface px-2.5 text-xs text-ink outline-none focus:border-brand"
            >
              <option value="">All statuses</option>
              <option value="ACTIVE">Active</option>
              <option value="DRAFT">Draft</option>
              <option value="SUSPENDED">Suspended</option>
              <option value="CLOSED">Closed</option>
            </select>
            <Button size="sm" variant="secondary" onClick={() => void refresh()} disabled={refreshing}>
              <RefreshCw className={`size-3.5 ${refreshing ? "animate-spin" : ""}`} />
            </Button>
          </div>
        }
      />
      <CardBody>
        {filtered.length === 0 ? (
          <PortalEmptyState title="No branches found" description="No branches match your current search or filter." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[700px] text-left text-xs">
              <thead>
                <tr className="border-b border-line text-[11px] font-semibold uppercase tracking-wider text-muted">
                  <th className="px-3 py-2.5">Code</th>
                  <th className="px-3 py-2.5">Branch Name</th>
                  <th className="px-3 py-2.5">IFSC</th>
                  <th className="px-3 py-2.5">Location</th>
                  <th className="px-3 py-2.5">Manager</th>
                  <th className="px-3 py-2.5">Contact</th>
                  <th className="px-3 py-2.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line/60">
                {filtered.map((b) => (
                  <tr key={b.id} className="hover:bg-surface2/60">
                    <td className="px-3 py-3 font-mono font-semibold text-ink">
                      <span className="inline-flex items-center gap-1.5">
                        <Building2 className="size-3.5 text-brand" /> {b.branchCode}
                      </span>
                    </td>
                    <td className="px-3 py-3 font-medium text-ink">{b.name}</td>
                    <td className="px-3 py-3 font-mono text-ink">{b.ifsc}</td>
                    <td className="px-3 py-3 text-muted">{b.city}{b.state ? `, ${b.state}` : ""}</td>
                    <td className="px-3 py-3 text-muted">{b.managerName}</td>
                    <td className="px-3 py-3 text-muted">{b.contactPhone}</td>
                    <td className="px-3 py-3"><StatusBadge status={b.status} /></td>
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
