export const instant = false;

import { PortalShell } from "@/components/layout/portal-shell";
import { CustomerOverview } from "@/components/customer/customer-overview";

export default async function CustomerHomePage() {
  return (
    <PortalShell
      portal="CUSTOMER"
      permission="portal.customer.access"
      title="Customer Banking"
      subtitle="Accounts, available balances, cards, deposits, loans, and recent activity"
    >
      <CustomerOverview />
    </PortalShell>
  );
}
