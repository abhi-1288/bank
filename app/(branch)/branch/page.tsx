export const instant = false;

import { PortalShell } from "@/components/layout/portal-shell";
import { BranchOverview } from "@/components/branch/branch-overview";

export default async function BranchOverviewPage() {
  return (
    <PortalShell
      portal="BRANCH"
      permission="portal.branch.access"
      title="Branch Workbench"
      subtitle="Scoped to your assigned branch — day status, vault, teller cash, and queue"
    >
      <BranchOverview />
    </PortalShell>
  );
}
