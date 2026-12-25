"use client";

import { useMemo, useState, type FormEvent } from "react";
import { Building2, Plus, RefreshCw, Search, X } from "lucide-react";
import { usePortalData } from "@/components/banking/portal-data-hook";
import { PortalEmptyState, PortalErrorState, PortalLoadingSkeleton } from "@/components/ui/portal-data-state";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/badge";
import { Alert } from "@/components/ui/feedback";
import { formatDateTime } from "@/lib/format";

interface TenantItem {
  tenant_id?: string;
  id?: string;
  tenant_code?: string;
  tenantCode?: string;
  display_name?: string;
  displayName?: string;
  legal_name?: string;
  legalName?: string;
  status: string;
  default_currency?: string;
  currency?: string;
  timezone?: string;
  created_at?: string;
  createdAt?: string;
}

interface TenantsResponse {
  items?: TenantItem[];
  tenants?: TenantItem[];
}

export function TenantsConsole() {
  const { data, loading, refreshing, error, refresh, mutate } = usePortalData<TenantsResponse>("/api/v1/platform/tenants");
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [tenantCode, setTenantCode] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [legalName, setLegalName] = useState("");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const normalized = useMemo(() => {
    const raw = data?.items ?? data?.tenants ?? [];
    return raw.map((t) => ({
      id: t.id ?? t.tenant_id ?? "",
      tenantCode: t.tenantCode ?? t.tenant_code ?? "",
      displayName: t.displayName ?? t.display_name ?? "",
      legalName: t.legalName ?? t.legal_name ?? "",
      status: t.status,
      currency: t.currency ?? t.default_currency ?? "INR",
      timezone: t.timezone ?? "Asia/Kolkata",
      createdAt: t.createdAt ?? t.created_at ?? "",
    }));
  }, [data]);

  const filtered = useMemo(
    () =>
      normalized.filter((t) => {
        if (statusFilter && t.status !== statusFilter) return false;
        if (!query) return true;
        return `${t.tenantCode} ${t.displayName} ${t.legalName}`.toLowerCase().includes(query.toLowerCase());
      }),
    [normalized, query, statusFilter],
  );

  const handleProvision = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSaving(true);
    const result = await mutate(
      "/api/v1/platform/tenants",
      {
        method: "POST",
        body: {
          tenantCode: tenantCode.trim().toUpperCase(),
          displayName: displayName.trim(),
          legalName: legalName.trim() || displayName.trim(),
          defaultCurrency: "INR",
          timezone: "Asia/Kolkata",
        },
      },
      "Tenant provisioned",
      `${tenantCode.trim().toUpperCase()} persisted to PostgreSQL.`,
    );
    setSaving(false);
    if (!result.ok) {
      setFormError(result.error);
      return;
    }
    setCreateOpen(false);
    setTenantCode("");
    setDisplayName("");
    setLegalName("");
  };

  const handleToggleStatus = async (tenant: (typeof normalized)[number]) => {
    const nextStatus = tenant.status === "ACTIVE" ? "SUSPENDED" : "ACTIVE";
    await mutate(
      `/api/v1/platform/tenants/${tenant.id}`,
      { method: "PATCH", body: { status: nextStatus } },
      `Tenant ${nextStatus.toLowerCase()}`,
      `${tenant.tenantCode} updated to ${nextStatus}.`,
    );
  };

  if (loading && !data) return <PortalLoadingSkeleton cards={0} rows={6} />;
  if (error) return <PortalErrorState error={error} onRetry={() => void refresh()} />;

  return (
    <div className="space-y-5">
      <Card>
        <CardHeader
          title="Tenant banks"
          subtitle="Provision and govern isolated multi-bank tenants in PostgreSQL"
          action={
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted" />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Code or bank name…"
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
                <option value="SUSPENDED">Suspended</option>
                <option value="PROVISIONING">Provisioning</option>
              </select>
              <Button size="sm" variant="secondary" onClick={() => void refresh()} disabled={refreshing}>
                <RefreshCw className={`size-3.5 ${refreshing ? "animate-spin" : ""}`} />
              </Button>
              <Button size="sm" onClick={() => { setFormError(null); setCreateOpen(true); }}>
                <Plus className="size-3.5" /> Provision bank
              </Button>
            </div>
          }
        />
        <CardBody>
          {filtered.length === 0 ? (
            <PortalEmptyState
              title="No matching tenant banks"
              description={normalized.length === 0 ? "Provision your first tenant bank to get started." : "Try clearing your search or status filter."}
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-left text-xs">
                <thead>
                  <tr className="border-b border-line text-[11px] font-semibold uppercase tracking-wider text-muted">
                    <th className="px-3 py-2.5">Code</th>
                    <th className="px-3 py-2.5">Bank Name</th>
                    <th className="px-3 py-2.5">Currency / TZ</th>
                    <th className="px-3 py-2.5">Status</th>
                    <th className="px-3 py-2.5">Provisioned</th>
                    <th className="px-3 py-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line/60">
                  {filtered.map((t) => (
                    <tr key={t.id} className="hover:bg-surface2/60">
                      <td className="px-3 py-3 font-mono font-semibold text-ink">
                        <span className="inline-flex items-center gap-1.5">
                          <Building2 className="size-3.5 text-brand" /> {t.tenantCode}
                        </span>
                      </td>
                      <td className="px-3 py-3">
                        <div className="font-medium text-ink">{t.displayName}</div>
                        <div className="text-[11px] text-muted">{t.legalName}</div>
                      </td>
                      <td className="px-3 py-3 text-muted">{t.currency} · {t.timezone}</td>
                      <td className="px-3 py-3"><StatusBadge status={t.status} /></td>
                      <td className="px-3 py-3 text-muted">{t.createdAt ? formatDateTime(t.createdAt) : "—"}</td>
                      <td className="px-3 py-3 text-right">
                        <Button
                          size="sm"
                          variant={t.status === "ACTIVE" ? "secondary" : "primary"}
                          onClick={() => void handleToggleStatus(t)}
                        >
                          {t.status === "ACTIVE" ? "Suspend" : "Activate"}
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardBody>
      </Card>

      {createOpen ? (
        <div className="fixed inset-0 z-[1200] flex items-center justify-center bg-slate-950/55 p-4">
          <div role="dialog" aria-modal="true" className="w-full max-w-md rounded-2xl border border-line bg-surface shadow-2xl">
            <div className="flex items-center justify-between border-b border-line px-5 py-4">
              <h2 className="text-sm font-semibold text-ink">Provision tenant bank</h2>
              <Button size="sm" variant="ghost" onClick={() => setCreateOpen(false)} aria-label="Close">
                <X className="size-4" />
              </Button>
            </div>
            <form onSubmit={(e) => void handleProvision(e)} className="space-y-4 p-5">
              {formError ? <Alert tone="danger" title="Provisioning failed"><pre className="whitespace-pre-wrap font-mono text-xs">{formError}</pre></Alert> : null}
              <label className="block space-y-1 text-xs">
                <span className="font-medium text-ink">Bank tenant code</span>
                <input
                  required
                  minLength={2}
                  maxLength={16}
                  pattern="[A-Za-z0-9]+"
                  value={tenantCode}
                  onChange={(e) => setTenantCode(e.target.value.toUpperCase())}
                  placeholder="e.g. KAVERI"
                  className="h-9 w-full rounded-lg border border-line bg-surface px-3 font-mono text-sm text-ink outline-none focus:border-brand"
                />
              </label>
              <label className="block space-y-1 text-xs">
                <span className="font-medium text-ink">Display name</span>
                <input
                  required
                  minLength={2}
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="e.g. Kaveri Cooperative Bank"
                  className="h-9 w-full rounded-lg border border-line bg-surface px-3 text-sm text-ink outline-none focus:border-brand"
                />
              </label>
              <label className="block space-y-1 text-xs">
                <span className="font-medium text-ink">Legal entity name</span>
                <input
                  value={legalName}
                  onChange={(e) => setLegalName(e.target.value)}
                  placeholder="e.g. Kaveri Cooperative Bank Ltd."
                  className="h-9 w-full rounded-lg border border-line bg-surface px-3 text-sm text-ink outline-none focus:border-brand"
                />
              </label>
              <div className="flex justify-end gap-2 border-t border-line pt-4">
                <Button type="button" variant="secondary" onClick={() => setCreateOpen(false)}>Cancel</Button>
                <Button type="submit" disabled={saving}>{saving ? "Provisioning…" : "Provision bank"}</Button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}
