"use client";

import { useMemo, useState } from "react";
import { RefreshCw, Search, Users } from "lucide-react";
import { usePortalData } from "@/components/banking/portal-data-hook";
import { PortalEmptyState, PortalErrorState, PortalLoadingSkeleton } from "@/components/ui/portal-data-state";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/badge";

interface EmployeeRow {
  id?: string;
  employee_id?: string;
  employeeNo?: string;
  employee_no?: string;
  fullName?: string;
  display_name?: string;
  email?: string;
  branchName?: string | null;
  branch?: string | null;
  department?: string | null;
  designation?: string | null;
  roleCodes?: string[];
  status: string;
}

export function EmployeesConsole() {
  const { data, loading, refreshing, error, refresh } = usePortalData<{ items: EmployeeRow[] }>(
    "/api/v1/bank-admin/employees?limit=100",
  );
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("");

  const employees = useMemo(
    () =>
      (data?.items ?? []).map((e, idx) => ({
        id: e.id ?? e.employee_id ?? e.email ?? e.employeeNo ?? e.employee_no ?? `emp-${idx}`,
        employeeNo: e.employeeNo ?? e.employee_no ?? "—",
        fullName: e.fullName ?? e.display_name ?? "Staff Member",
        email: e.email ?? "—",
        branchName: e.branchName ?? e.branch ?? "Head Office",
        department: e.department ?? "Operations",
        designation: e.designation ?? "Officer",
        roles: e.roleCodes ?? [],
        status: e.status,
      })),
    [data],
  );

  const filtered = useMemo(
    () =>
      employees.filter((e) => {
        if (statusFilter && e.status !== statusFilter) return false;
        if (!query) return true;
        return `${e.employeeNo} ${e.fullName} ${e.email} ${e.branchName} ${e.designation} ${e.roles.join(" ")}`
          .toLowerCase()
          .includes(query.toLowerCase());
      }),
    [employees, query, statusFilter],
  );

  if (loading && !data) return <PortalLoadingSkeleton cards={0} rows={6} />;
  if (error) return <PortalErrorState error={error} onRetry={() => void refresh()} />;

  return (
    <Card>
      <CardHeader
        title="Employee directory"
        subtitle="Role assignments, branch mappings, and active status from PostgreSQL"
        action={
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="ID, name, email, role…"
                className="h-9 w-56 rounded-lg border border-line bg-surface pl-8 pr-3 text-xs text-ink outline-none focus:border-brand"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="h-9 rounded-lg border border-line bg-surface px-2.5 text-xs text-ink outline-none focus:border-brand"
            >
              <option value="">All statuses</option>
              <option value="ACTIVE">Active</option>
              <option value="INVITED">Invited</option>
              <option value="SUSPENDED">Suspended</option>
            </select>
            <Button size="sm" variant="secondary" onClick={() => void refresh()} disabled={refreshing}>
              <RefreshCw className={`size-3.5 ${refreshing ? "animate-spin" : ""}`} />
            </Button>
          </div>
        }
      />
      <CardBody>
        {filtered.length === 0 ? (
          <PortalEmptyState title="No employees found" description="No employee records match your current search or filter." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-xs">
              <thead>
                <tr className="border-b border-line text-[11px] font-semibold uppercase tracking-wider text-muted">
                  <th className="px-3 py-2.5">Employee ID</th>
                  <th className="px-3 py-2.5">Name & Email</th>
                  <th className="px-3 py-2.5">Branch</th>
                  <th className="px-3 py-2.5">Department / Designation</th>
                  <th className="px-3 py-2.5">Roles</th>
                  <th className="px-3 py-2.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line/60">
                {filtered.map((e) => (
                  <tr key={e.id} className="hover:bg-surface2/60">
                    <td className="px-3 py-3 font-mono font-semibold text-ink">
                      <span className="inline-flex items-center gap-1.5">
                        <Users className="size-3.5 text-brand" /> {e.employeeNo}
                      </span>
                    </td>
                    <td className="px-3 py-3">
                      <div className="font-medium text-ink">{e.fullName}</div>
                      <div className="text-[11px] text-muted">{e.email}</div>
                    </td>
                    <td className="px-3 py-3 text-muted">{e.branchName}</td>
                    <td className="px-3 py-3">
                      <div className="text-ink">{e.designation}</div>
                      <div className="text-[11px] text-muted">{e.department}</div>
                    </td>
                    <td className="px-3 py-3 text-muted">{e.roles.length ? e.roles.join(", ") : "—"}</td>
                    <td className="px-3 py-3"><StatusBadge status={e.status} /></td>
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
