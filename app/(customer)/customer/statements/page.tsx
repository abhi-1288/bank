export const instant = false;

import { PortalShell } from "@/components/layout/portal-shell";
import { CustomerStatementsConsole } from "@/components/customer/customer-statements-console";

export default async function CustomerStatementsPage() {
  return (
    <PortalShell
      portal="CUSTOMER"
      permission="portal.customer.access"
      title="Account Statements"
      subtitle="Filterable transaction ledger with CSV export, print-ready view, and email sandbox"
    >
      <CustomerStatementsConsole />
    </PortalShell>
  );
}
