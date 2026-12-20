export const instant = false;

import { PortalShell } from "@/components/layout/portal-shell";
import { Card, CardHeader } from "@/components/ui/card";
import { DataTable, type Column } from "@/components/ui/data-table";
import { StatusBadge } from "@/components/ui/badge";
import { Alert } from "@/components/ui/feedback";
import { ProvisionTenantForm } from "@/components/platform/provision-tenant-form";
import { query } from "@/lib/db/pool";

type TenantRow = Record<string, unknown>;

const columns: Array<Column<TenantRow>> = [
  { key: "code", header: "Code", render: (row) => <span className="font-semibold">{String(row.tenant_code)}</span> },
  { key: "legal", header: "Legal name", render: (row) => String(row.legal_name) },
  { key: "display", header: "Display name", render: (row) => String(row.display_name) },
  { key: "status", header: "Status", render: (row) => <StatusBadge status={String(row.status)} /> },
  { key: "tz", header: "Timezone", render: (row) => String(row.timezone) },
];

export default async function TenantsPage() {
  let tenants: TenantRow[] = [];
  let dbError = false;
  try {
    const result = await query(
      `SELECT tenant_code, legal_name, display_name, status, timezone FROM platform.tenants ORDER BY created_at DESC LIMIT 100`,
    );
    tenants = result.rows;
  } catch {
    dbError = true;
  }

  return (
    <PortalShell
      portal="PLATFORM"
      permission="platform.tenant.read"
      title="Tenant banks"
      subtitle="Provision and review participating banks"
      actions={<ProvisionTenantForm />}
    >
      <Card>
        <CardHeader title="Registry" subtitle="Platform admins never see tenant customer financial data" />
        {dbError ? <div className="p-5"><Alert tone="warning" title="Database not initialized">Run the migration and seed scripts first.</Alert></div> : <DataTable columns={columns} rows={tenants} empty="No tenants yet." />}
      </Card>
    </PortalShell>
  );
}
