export const instant = false;

import { requirePagePermission } from "@/lib/auth/access";
import { PortalShell } from "@/components/layout/portal-shell";
import { BranchOverview } from "@/components/branch/branch-overview";

export default async function BranchOverviewPage() {
  const { permissions } = await requirePagePermission("portal.branch.access");
  return (
    <PortalShell
      portal="BRANCH"
      permission="portal.branch.access"
      title="Branch Workbench"
      subtitle="Scoped to your assigned branch — onboarding, accounts, KYC, service requests, and teller status"
    >
      <BranchOverview permissions={permissions} />
    </PortalShell>
  );
}
