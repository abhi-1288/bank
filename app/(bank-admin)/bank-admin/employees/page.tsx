export const instant = false;

import { redirect } from "next/navigation";
import { loadPermissions, requirePageSession } from "@/lib/auth/access";
import { PortalShell } from "@/components/layout/portal-shell";
import { EmployeesConsole } from "@/components/bank-admin/employees-console";

export default async function BankAdminEmployeesPage() {
  const session = await requirePageSession("BANK_ADMIN");
  if (!session.tenantId) redirect("/bank-admin/setup");
  const permissions = await loadPermissions(session);
  return (
    <PortalShell
      portal="BANK_ADMIN"
      permission="tenant.employee.read"
      title="Employees"
      subtitle="Create identities, manage roles and status, transfer, promote, and revoke sessions"
    >
      <EmployeesConsole permissions={permissions} />
    </PortalShell>
  );
}
