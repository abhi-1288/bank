"use client";

import Link from "next/link";
import { Activity, ArrowRight, Building2, Database, RefreshCw, ShieldCheck, Users } from "lucide-react";
import { usePortalData } from "@/components/banking/portal-data-hook";
import { PortalEmptyState, PortalErrorState, PortalLoadingSkeleton } from "@/components/ui/portal-data-state";
import { StatCard } from "@/components/ui/stat-card";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatDateTime } from "@/lib/format";

interface PlatformOverviewPayload {
  stats: {
    totalTenants: number;
    activeTenants: number;
    suspendedTenants: number;
    provisioningTenants: number;
    totalUsers: number;
  };
  database: { postgresConnected: boolean; mode: string; detail: string };
  tenants: Array<{
    id: string;
    tenantCode: string;
    displayName: string;
    legalName: string;
    status: string;
    currency: string;
    timezone: string;
    createdAt: string;
  }>;
  recentAudits: Array<{
    id: string;
    tenantId: string | null;
    action: string;
    entityType: string | null;
    entityId: string | null;
    createdAt: string;
  }>;
  generatedAt: string;
}

export function PlatformConsole() {
  const { data, loading, refreshing, error, refresh } = usePortalData<PlatformOverviewPayload>("/api/v1/platform/overview");

  if (loading && !data) return <PortalLoadingSkeleton cards={4} rows={5} />;
  if (error || !data) {
    return (
      <PortalErrorState
        error={
          error ?? {
            message: "No response received from the platform overview endpoint.",
            status: 500,
            code: "EMPTY_RESPONSE",
            kind: "error",
          }
        }
        onRetry={() => void refresh()}
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-surface px-4 py-3">
        <div className="flex items-center gap-3">
          <span className="grid size-9 place-items-center rounded-xl bg-teal-500/10 text-teal-700 dark:text-teal-300">
            <Database className="size-4" />
          </span>
          <div>
            <p className="text-xs font-semibold text-ink">PostgreSQL control plane</p>
            <p className="text-[11px] text-muted">{data.database.detail}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button size="sm" variant="secondary" onClick={() => void refresh()} disabled={refreshing}>
            <RefreshCw className={`size-3.5 ${refreshing ? "animate-spin" : ""}`} /> Refresh
          </Button>
          <Link href="/platform/tenants">
            <Button size="sm">
              Manage tenants <ArrowRight className="size-3.5" />
            </Button>
          </Link>
        </div>
      </div>

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Tenant banks" value={data.stats.totalTenants} hint={`${data.stats.provisioningTenants} provisioning`} icon={<Building2 className="size-5" />} />
        <StatCard label="Active banks" value={data.stats.activeTenants} hint="Serving customer & staff portals" icon={<ShieldCheck className="size-5" />} tone="success" />
        <StatCard label="Suspended banks" value={data.stats.suspendedTenants} hint="Access paused by platform ops" icon={<Activity className="size-5" />} tone={data.stats.suspendedTenants > 0 ? "warning" : "brand"} />
        <StatCard label="Registered identities" value={data.stats.totalUsers} hint="Across all tenant banks" icon={<Users className="size-5" />} />
      </section>

      <div className="grid gap-6 xl:grid-cols-5">
        <Card className="xl:col-span-3">
          <CardHeader
            title="Tenant bank registry"
            subtitle="Provisioned banks backed by PostgreSQL RLS"
            action={
              <Link href="/platform/tenants" className="text-xs font-semibold text-brand hover:underline">
                View all
              </Link>
            }
          />
          <CardBody>
            {data.tenants.length === 0 ? (
              <PortalEmptyState
                title="No tenant banks registered"
                description="Provision your first bank tenant from the Tenant Banks workspace."
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[540px] text-left text-xs">
                  <thead>
                    <tr className="border-b border-line text-[11px] font-semibold uppercase tracking-wider text-muted">
                      <th className="px-3 py-2">Code</th>
                      <th className="px-3 py-2">Bank Name</th>
                      <th className="px-3 py-2">Status</th>
                      <th className="px-3 py-2 text-right">Created</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line/60">
                    {data.tenants.slice(0, 8).map((t) => (
                      <tr key={t.id} className="hover:bg-surface2/60">
                        <td className="px-3 py-2.5 font-mono font-semibold text-ink">{t.tenantCode}</td>
                        <td className="px-3 py-2.5">
                          <div className="font-medium text-ink">{t.displayName}</div>
                          <div className="text-[11px] text-muted">{t.legalName}</div>
                        </td>
                        <td className="px-3 py-2.5">
                          <StatusBadge status={t.status} />
                        </td>
                        <td className="px-3 py-2.5 text-right text-muted">{formatDateTime(t.createdAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardBody>
        </Card>

        <Card className="xl:col-span-2">
          <CardHeader title="Recent audit events" subtitle="Latest tenant & security events" />
          <CardBody>
            {data.recentAudits.length === 0 ? (
              <PortalEmptyState title="No audit events" description="Audit entries will appear here as actions are persisted." />
            ) : (
              <ul className="space-y-2.5">
                {data.recentAudits.slice(0, 8).map((a) => (
                  <li key={a.id} className="flex items-start justify-between gap-3 border-b border-line/60 pb-2.5 last:border-0 last:pb-0">
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-ink">{a.action}</p>
                      <p className="text-[11px] text-muted">{a.entityType ?? "SYSTEM"} {a.entityId ? `· ${a.entityId.slice(0, 14)}` : ""}</p>
                    </div>
                    <span className="shrink-0 text-[11px] text-muted">{formatDateTime(a.createdAt)}</span>
                  </li>
                ))}
              </ul>
            )}
          </CardBody>
        </Card>
      </div>
    </div>
  );
}
