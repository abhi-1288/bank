export const instant = false;

import { PortalShell } from "@/components/layout/portal-shell";
import { CustomerPaymentsConsole } from "@/components/customer/customer-payments-console";

export default async function CustomerPaymentsPage() {
  return (
    <PortalShell
      portal="CUSTOMER"
      permission="portal.customer.access"
      title="Transfers & UPI"
      subtitle="Internal, NEFT, RTGS, IMPS, UPI QR, FASTag Sandbox, and standing instructions"
    >
      <CustomerPaymentsConsole />
    </PortalShell>
  );
}
