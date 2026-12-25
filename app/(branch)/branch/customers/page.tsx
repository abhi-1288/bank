export const instant = false;

import { requirePagePermission } from "@/lib/auth/access";
import { PortalShell } from "@/components/layout/portal-shell";
import { BranchCustomersConsole } from "@/components/branch/branch-customers-console";

export default async function BranchCustomersPage() {
  const { permissions } = await requirePagePermission("tenant.customer.read");
  return (
    <PortalShell
      portal="BRANCH"
      permission="tenant.customer.read"
      title="Customer Directory"
      subtitle="Search branch customers by CIF, name, account number, or IFSC — open Customer 360 and linked accounts"
    >
      <BranchCustomersConsole permissions={permissions} />
    </PortalShell>
  );
}
