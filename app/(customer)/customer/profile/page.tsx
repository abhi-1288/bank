export const instant = false;

import { PortalShell } from "@/components/layout/portal-shell";
import { CustomerProfileConsole } from "@/components/customer/customer-profile-console";

export default async function CustomerProfilePage() {
  return (
    <PortalShell
      portal="CUSTOMER"
      permission="portal.customer.access"
      title="Profile & Security"
      subtitle="KYC record, corporate payment batches, disputes, and active device sessions"
    >
      <CustomerProfileConsole />
    </PortalShell>
  );
}
