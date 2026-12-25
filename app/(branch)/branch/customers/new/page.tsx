export const instant = false;

import { PortalShell } from "@/components/layout/portal-shell";
import { CustomerRegistrationWizard } from "@/components/customers/customer-registration-wizard";

export default async function BranchRegisterCustomerPage() {
  return (
    <PortalShell
      portal="BRANCH"
      permission="tenant.customer.create"
      title="Register Customer"
      subtitle="Onboard a new customer with automatic CIF, signature serial, private KYC documents, and maker-checker approval"
    >
      <CustomerRegistrationWizard mode="BRANCH" />
    </PortalShell>
  );
}
