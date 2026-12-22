export const instant = false;

import { redirect } from "next/navigation";
import { loadPermissions, requirePageSession } from "@/lib/auth/access";
import { PortalShell } from "@/components/layout/portal-shell";
import { BranchesConsole } from "@/components/bank-admin/branches-console";

export default async function BankAdminBranchesPage() {
  const session = await requirePageSession("BANK_ADMIN");
  if (!session.tenantId) redirect("/bank-admin/setup");
  const permissions = await loadPermissions(session);
  return (
    <PortalShell
      portal="BANK_ADMIN"
      permission="tenant.branch.read"
      title="Branches"
      subtitle="Create, edit, suspend, assign managers, and inspect branch performance"
    >
      <BranchesConsole permissions={permissions} />
    </PortalShell>
  );
}
