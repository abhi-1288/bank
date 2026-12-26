export const instant = false;

import { requirePagePermission } from "@/lib/auth/access";
import { PortalShell } from "@/components/layout/portal-shell";
import { BranchServiceRequestsConsole } from "@/components/branch/branch-service-requests-console";

export default async function BranchServiceRequestsPage() {
  const { permissions } = await requirePagePermission("tenant.customer.read");
  return (
    <PortalShell
      portal="BRANCH"
      permission="tenant.customer.read"
      title="Service Requests"
      subtitle="Review customer-submitted service requests, forward for verification, and approve"
    >
      <BranchServiceRequestsConsole permissions={permissions} />
    </PortalShell>
  );
}
