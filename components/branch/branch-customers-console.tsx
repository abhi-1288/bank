"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Eye, Link2, Plus, RefreshCw, Search, UserPlus, Users } from "lucide-react";
import MuiAlert from "@mui/material/Alert";
import { usePortalData } from "@/components/banking/portal-data-hook";
import { PortalEmptyState, PortalErrorState, PortalLoadingSkeleton } from "@/components/ui/portal-data-state";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/badge";
import { OpenAccountDialog, type OpenAccountTarget } from "@/components/customers/open-account-dialog";
import type { CustomerRow } from "@/components/customers/types";
import { formatDateTime, formatINR } from "@/lib/format";

export function BranchCustomersConsole({ permissions = [] }: { permissions?: string[] }) {
  const canCreate = permissions.includes("tenant.customer.create");
  const canOpenAccount = permissions.includes("tenant.account.create");

  const { data, loading, refreshing, error, refresh } = usePortalData<{ items: CustomerRow[] }>(
    "/api/branch/customers?limit=150",
  );
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [kycFilter, setKycFilter] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const [openTarget, setOpenTarget] = useState<OpenAccountTarget | null>(null);

  const customers = useMemo(() => data?.items ?? [], [data]);

  const stats = useMemo(() => {
    const active = customers.filter((c) => c.status === "ACTIVE").length;
    const pendingKyc = customers.filter((c) => (c.kyc_status ?? "PENDING") !== "VERIFIED" && c.status !== "ACTIVE").length;
    const totalAccounts = customers.reduce((sum, c) => sum + Number(c.account_count ?? c.accounts?.length ?? 0), 0);
    const totalBalance = customers.reduce((sum, c) => sum + Number(c.total_balance_paise ?? 0), 0);
    return { total: customers.length, active, pendingKyc, totalAccounts, totalBalance };
  }, [customers]);

  const filtered = useMemo(
    () =>
      customers.filter((c) => {
        if (statusFilter && c.status !== statusFilter) return false;
        if (kycFilter && (c.kyc_status ?? "PENDING") !== kycFilter) return false;
        if (typeFilter && (c.customer_type ?? "INDIVIDUAL") !== typeFilter) return false;
        if (!query.trim()) return true;
        const accountNos = (c.accounts ?? []).map((a) => a.accountNumber).join(" ");
        return `${c.full_name} ${c.customer_no} ${c.email ?? ""} ${c.mobile ?? ""} ${c.branch_ifsc ?? ""} ${c.signature_serial_no ?? ""} ${accountNos}`
          .toLowerCase()
          .includes(query.toLowerCase());
      }),
    [customers, query, statusFilter, kycFilter, typeFilter],
  );

  if (loading && !data) return <PortalLoadingSkeleton cards={4} rows={6} />;
  if (error) return <PortalErrorState error={error} onRetry={() => void refresh()} />;

  return (
    <div className="space-y-5">
      {notice ? (
        <MuiAlert severity="success" onClose={() => setNotice(null)} sx={{ borderRadius: 2 }}>
          {notice}
        </MuiAlert>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Metric label="Branch customers" value={String(stats.total)} hint={`${stats.active} active`} />
        <Metric label="KYC pending / review" value={String(stats.pendingKyc)} hint="Awaiting checker approval" />
        <Metric label="Linked accounts" value={String(stats.totalAccounts)} hint="Single CIF per customer" />
        <Metric label="Branch balances" value={formatINR(stats.totalBalance, true)} mono />
      </div>

      <Card>
        <CardHeader
          title="Branch customer directory"
          subtitle="Server-scoped strictly to your assigned branch — single customer identity linked to all accounts"
          action={
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted" />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="CIF, name, account, IFSC…"
                  className="h-9 w-52 rounded-lg border border-line bg-surface pl-8 pr-3 text-xs text-ink outline-none focus:border-brand"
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
                <option value="SUSPENDED">Suspended</option>
              </select>
              <select
                value={kycFilter}
                onChange={(e) => setKycFilter(e.target.value)}
                className="h-9 rounded-lg border border-line bg-surface px-2.5 text-xs text-ink outline-none focus:border-brand"
              >
                <option value="">All KYC</option>
                <option value="PENDING">Pending</option>
                <option value="SUBMITTED">Submitted</option>
                <option value="VERIFIED">Verified</option>
                <option value="REJECTED">Rejected</option>
              </select>
              <select
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
                className="h-9 rounded-lg border border-line bg-surface px-2.5 text-xs text-ink outline-none focus:border-brand"
              >
                <option value="">All types</option>
                <option value="INDIVIDUAL">Individual</option>
                <option value="BUSINESS">Business</option>
                <option value="JOINT">Joint</option>
                <option value="MINOR">Minor</option>
              </select>
              <Button size="sm" variant="secondary" onClick={() => void refresh()} disabled={refreshing}>
                <RefreshCw className={`size-3.5 ${refreshing ? "animate-spin" : ""}`} />
              </Button>
              {canCreate ? (
                <Link
                  href="/branch/customers/new"
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-brand px-3 text-xs font-semibold text-white hover:opacity-95"
                >
                  <UserPlus className="size-3.5" /> Register customer
                </Link>
              ) : null}
            </div>
          }
        />
        <CardBody>
          {filtered.length === 0 ? (
            <PortalEmptyState
              title="No branch customers found"
              description={
                customers.length === 0
                  ? "No customer records are mapped to your branch yet."
                  : "No customer records match the current search or filters."
              }
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[920px] text-left text-xs">
                <thead>
                  <tr className="border-b border-line text-[11px] font-semibold uppercase tracking-wider text-muted">
                    <th className="px-3 py-2.5">Customer / CIF</th>
                    <th className="px-3 py-2.5">Contact</th>
                    <th className="px-3 py-2.5">Linked Accounts</th>
                    <th className="px-3 py-2.5 text-right">Total Balance</th>
                    <th className="px-3 py-2.5">KYC / Status</th>
                    <th className="px-3 py-2.5">Onboarded</th>
                    <th className="px-3 py-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line/60">
                  {filtered.map((c) => {
                    const accts = Array.isArray(c.accounts) ? c.accounts : [];
                    const count = Number(c.account_count ?? accts.length);
                    const balance = Number(c.total_balance_paise ?? 0);
                    return (
                      <tr key={c.customer_id} className="hover:bg-surface2/60">
                        <td className="px-3 py-3">
                          <Link href={`/branch/customers/${c.customer_id}`} className="font-semibold text-ink hover:text-brand">
                            {c.full_name}
                          </Link>
                          <div className="mt-0.5 flex items-center gap-1.5 font-mono text-[11px] text-muted">
                            <Users className="size-3 text-brand" /> {c.customer_no} · {c.customer_type ?? "INDIVIDUAL"}
                          </div>
                        </td>
                        <td className="px-3 py-3 text-muted">
                          <div>{c.email ?? "—"}</div>
                          {c.mobile ? <div className="text-[11px]">{c.mobile}</div> : null}
                        </td>
                        <td className="px-3 py-3">
                          {count === 0 ? (
                            <span className="text-muted">No accounts yet</span>
                          ) : (
                            <div className="space-y-0.5">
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
                        <td className="px-3 py-3 text-right font-mono font-semibold text-ink">
                          {formatINR(balance)}
                        </td>
                        <td className="px-3 py-3">
                          <div className="flex flex-wrap gap-1">
                            <StatusBadge status={c.kyc_status ?? (c.status === "ACTIVE" ? "VERIFIED" : "PENDING")} />
                            <StatusBadge status={c.status} />
                          </div>
                        </td>
                        <td className="px-3 py-3 text-muted">
                          {c.created_at ? formatDateTime(c.created_at) : "—"}
                        </td>
                        <td className="px-3 py-3">
                          <div className="flex items-center justify-end gap-1.5">
                            <Link
                              href={`/branch/customers/${c.customer_id}`}
                              className="inline-flex h-8 items-center gap-1 rounded-lg border border-line bg-surface px-2.5 text-[11px] font-semibold text-ink hover:bg-surface2"
                            >
                              <Eye className="size-3.5" /> 360
                            </Link>
                            {canOpenAccount ? (
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() =>
                                  setOpenTarget({
                                    id: c.customer_id,
                                    customerNo: c.customer_no,
                                    fullName: c.full_name,
                                    kycStatus: c.kyc_status,
                                    status: c.status,
                                    primaryBranchId: c.primary_branch_id ?? null,
                                  })
                                }
                              >
                                <Plus className="size-3.5" /> Account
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
          )}
        </CardBody>
      </Card>

      <OpenAccountDialog
        target={openTarget}
        mode="BRANCH"
        onClose={() => setOpenTarget(null)}
        onSuccess={(res) => {
          setOpenTarget(null);
          setNotice(
            res.status === "PENDING_APPROVAL"
              ? `Account ${res.accountNumber} (${res.productName}) submitted for checker approval.`
              : `Account ${res.accountNumber} (${res.productName}) opened.`,
          );
          void refresh();
        }}
      />
    </div>
  );
}

function Metric({ label, value, hint, mono }: { label: string; value: string; hint?: string; mono?: boolean }) {
  return (
    <div className="rounded-2xl border border-line bg-surface px-4 py-3">
      <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">{label}</p>
      <p className={`mt-1 text-xl font-bold text-ink ${mono ? "font-mono" : ""}`}>{value}</p>
      {hint ? <p className="text-[11px] text-muted">{hint}</p> : null}
    </div>
  );
}