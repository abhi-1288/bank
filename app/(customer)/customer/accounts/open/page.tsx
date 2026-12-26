export const instant = false;

import { PortalShell } from "@/components/layout/portal-shell";
import { CustomerAccountOpeningConsole } from "@/components/customer/customer-account-opening-console";

export default async function CustomerAccountOpeningPage() {
  return (
    <PortalShell
      portal="CUSTOMER"
      permission="portal.customer.access"
      title="Open another account"
      subtitle="Request an additional savings or current account for your customer profile"
    >
      <CustomerAccountOpeningConsole />
    </PortalShell>
  );
}
