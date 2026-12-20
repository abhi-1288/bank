export const instant = false;

import { PortalShell } from "@/components/layout/portal-shell";
import { CustomerDepositsLoansConsole } from "@/components/customer/customer-deposits-loans-console";

export default async function CustomerDepositsLoansPage() {
  return (
    <PortalShell
      portal="CUSTOMER"
      permission="portal.customer.access"
      title="Deposits & Loans"
      subtitle="FD/RD booking with maturity calculator and loan applications with EMI schedule"
    >
      <CustomerDepositsLoansConsole />
    </PortalShell>
  );
}
