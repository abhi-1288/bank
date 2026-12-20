export const instant = false;

import Link from "next/link";
import { Activity, Building2, CircleCheck } from "lucide-react";
import { PortalShell } from "@/components/layout/portal-shell";
import { Card, CardHeader } from "@/components/ui/card";
import { StatCard } from "@/components/ui/stat-card";
import { DataTable, type Column } from "@/components/ui/data-table";
import { StatusBadge } from "@/components/ui/badge";
import { Alert } from "@/components/ui/feedback";
import { Button } from "@/components/ui/button";
import { getPlatformOverview } from "@/lib/queries/overview";

type TenantRow = Record<string, unknown>;

const columns: Array<Column<TenantRow>> = [
  { key: "code", header: "Tenant", render: (row) => <span className="font-semibold">{String(row.tenant_code)}</span> },
  { key: "name", header: "Display name", render: (row) => String(row.display_name ?? "—") },
  { key: "status", header: "Status", render: (row) => <StatusBadge status={String(row.status)} /> },
  { key: "currency", header: "Currency", render: (row) => String(row.default_currency) },
  {
    key: "created",
    header: "Created",
    render: (row) => new Date(String(row.created_at)).toLocaleDateString("en-IN"),
  },
];

export default async function PlatformOverviewPage() {
  let data: Awaited<ReturnType<typeof getPlatformOverview>>;
  let dbError = false;
  try {
    data = await getPlatformOverview();
  } catch {
    dbError = true;
    data = { total: 0, active: 0, tenants: [] };
  }

  return (
    <PortalShell
      portal="PLATFORM"
      permission="portal.platform.access"
      title="Platform overview"
      subtitle="Tenant control plane and system posture"
    >
      <div className="space-y-6">
        {dbError ? (
          <Alert tone="warning" title="Database not initialized">
            Run the setup, migration and seed scripts to load synthetic tenants. Pages remain available.
          </Alert>
        ) : null}
        <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          <StatCard label="Tenant banks" value={data.total} icon={<Building2 className="size-5" />} hint="Registry entries" />
          <StatCard label="Active tenants" value={data.active} tone="success" icon={<CircleCheck className="size-5" />} hint="Ready for use" />
          <StatCard label="Platform services" value="Node · PG" tone="brand" icon={<Activity className="size-5" />} hint="Foundation phase" />
        </section>
        <Card>
          <CardHeader
            title="Recent tenants"
            subtitle="Newest provisioning activity"
            action={<Link href="/platform/tenants"><Button variant="secondary" size="sm">View all</Button></Link>}
          />
          <DataTable columns={columns} rows={data.tenants} empty="No tenants provisioned yet." />
        </Card>
      </div>
    </PortalShell>
  );
}
