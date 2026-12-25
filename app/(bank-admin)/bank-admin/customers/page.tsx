export const instant = false;

import { redirect } from "next/navigation";
import { loadPermissions, requirePageSession } from "@/lib/auth/access";
import { PortalShell } from "@/components/layout/portal-shell";
import { CustomersConsole } from "@/components/bank-admin/customers-console";

export default async function BankAdminCustomersPage() {
  const session = await requirePageSession("BANK_ADMIN");
  if (!session.tenantId) redirect("/bank-admin/setup");
  const permissions = await loadPermissions(session);
  return (
    <PortalShell
      portal="BANK_ADMIN"
      permission="tenant.customer.read"
      title="Customers"
      subtitle="Manage customer profiles, single-identity records, and linked bank accounts"
    >
      <CustomersConsole permissions={permissions} />
    </PortalShell>
  );
}
