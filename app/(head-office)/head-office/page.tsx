export const instant = false;

import Link from "next/link";
import { Building2, ShieldCheck, Users, UserRound } from "lucide-react";
import { requirePageSession } from "@/lib/auth/access";
import { PortalShell } from "@/components/layout/portal-shell";
import { Card, CardHeader } from "@/components/ui/card";
import { StatCard } from "@/components/ui/stat-card";
import { Alert } from "@/components/ui/feedback";
import { Button } from "@/components/ui/button";
import { getTenantOverview } from "@/lib/queries/overview";

export default async function HeadOfficeOverviewPage() {
  const session = await requirePageSession("HEAD_OFFICE");
  let overview = { branches: 0, employees: 0, customers: 0 };
  let dbError = false;
  try {
    overview = await getTenantOverview(session.tenantId!);
  } catch {
    dbError = true;
  }

  return (
    <PortalShell
      portal="HEAD_OFFICE"
      permission="portal.head_office.access"
      title="Head Office overview"
      subtitle={`${session.tenantName ?? "Tenant"} · bank-wide oversight`}
    >
      <div className="space-y-6">
        {dbError ? <Alert tone="warning" title="Database not initialized">Run the migration and seed scripts to load synthetic branches, employees and customers.</Alert> : null}
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard label="Branches" value={overview.branches} icon={<Building2 className="size-5" />} />
          <StatCard label="Employees" value={overview.employees} icon={<Users className="size-5" />} />
          <StatCard label="Customers" value={overview.customers} tone="success" icon={<UserRound className="size-5" />} />
          <StatCard label="Access model" value="RBAC" tone="warning" icon={<ShieldCheck className="size-5" />} hint="Deny by default" />
        </div>
        <Card>
          <CardHeader title="Control workspace" subtitle="Identity and access foundations are live in this phase" />
          <div className="flex flex-wrap gap-3 p-5">
            <Link href="/head-office/branches"><Button variant="secondary" size="sm">Branches</Button></Link>
            <Link href="/head-office/employees"><Button variant="secondary" size="sm">Employees</Button></Link>
            <Link href="/head-office/access"><Button variant="secondary" size="sm">Access control</Button></Link>
          </div>
        </Card>
      </div>
    </PortalShell>
  );
}
