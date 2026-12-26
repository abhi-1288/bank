export const instant = false;

import { PortalShell } from "@/components/layout/portal-shell";
import { CustomerServiceRequestsConsole } from "@/components/customer/customer-service-requests-console";

export default async function CustomerServiceRequestsPage() {
  return (
    <PortalShell
      portal="CUSTOMER"
      permission="portal.customer.access"
      title="Service requests"
      subtitle="Request any banking service and track branch verification and approval"
    >
      <CustomerServiceRequestsConsole />
    </PortalShell>
  );
}
