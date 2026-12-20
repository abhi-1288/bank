export const instant = false;

import { PortalShell } from "@/components/layout/portal-shell";
import { BranchCustomersConsole } from "@/components/branch/branch-customers-console";

export default async function BranchCustomersPage() {
  return (
    <PortalShell
      portal="BRANCH"
      permission="tenant.customer.read"
      title="Customers & Onboarding"
      subtitle="Search by IFSC, account number, or CIF — onboard customers via maker-checker"
    >
      <BranchCustomersConsole />
    </PortalShell>
  );
}
