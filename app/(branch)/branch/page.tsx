export const instant = false;

import Link from "next/link";
import { UserRound, Users, ClipboardList } from "lucide-react";
import { requirePageSession } from "@/lib/auth/access";
import { PortalShell } from "@/components/layout/portal-shell";
import { Card, CardHeader } from "@/components/ui/card";
import { StatCard } from "@/components/ui/stat-card";
import { Alert } from "@/components/ui/feedback";
import { Button } from "@/components/ui/button";
import { getMyBranchId, getTenantOverview } from "@/lib/queries/overview";

export default async function BranchOverviewPage() {
  const session = await requirePageSession("BRANCH");
  let branchId: string | null = null;
  let overview = { branches: 0, employees: 0, customers: 0 };
  let dbError = false;
  try {
    branchId = await getMyBranchId(session.tenantId!, session.userId!);
    overview = await getTenantOverview(session.tenantId!, branchId);
  } catch {
    dbError = true;
  }

  return (
    <PortalShell portal="BRANCH" permission="portal.branch.access" title="Branch overview" subtitle="Scope limited to your assigned branch">
      <div className="space-y-6">
        {dbError ? <Alert tone="warning" title="Database not initialized">Run the migration and seed scripts to load synthetic records.</Alert> : null}
        <div className="grid gap-4 sm:grid-cols-3">
          <StatCard label="Branch customers" value={overview.customers} tone="success" icon={<UserRound className="size-5" />} />
          <StatCard label="Branch employees" value={overview.employees} icon={<Users className="size-5" />} />
          <StatCard label="Scope" value={branchId ? "Branch" : "Unassigned"} tone="warning" icon={<ClipboardList className="size-5" />} hint="ABAC enforced on lists" />
        </div>
        <Card>
          <CardHeader title="Quick actions" subtitle="Customer identity is available in this phase; accounts and ledger follow later" />
          <div className="flex flex-wrap gap-3 p-5">
            <Link href="/branch/customers"><Button variant="secondary" size="sm">Find a customer</Button></Link>
          </div>
        </Card>
      </div>
    </PortalShell>
  );
}
