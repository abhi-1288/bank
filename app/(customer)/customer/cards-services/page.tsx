export const instant = false;

import { PortalShell } from "@/components/layout/portal-shell";
import { CustomerCardsServicesConsole } from "@/components/customer/customer-cards-services-console";

export default async function CustomerCardsServicesPage() {
  return (
    <PortalShell
      portal="CUSTOMER"
      permission="portal.customer.access"
      title="Cards & Services"
      subtitle="Card controls, Green PIN sandbox, cheque books, stop payments, and demand drafts"
    >
      <CustomerCardsServicesConsole />
    </PortalShell>
  );
}
