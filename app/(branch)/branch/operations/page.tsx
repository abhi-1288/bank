export const instant = false;

import { PortalShell } from "@/components/layout/portal-shell";
import { BranchOperationsConsole } from "@/components/branch/branch-operations-console";

export default async function BranchOperationsPage() {
  return (
    <PortalShell
      portal="BRANCH"
      permission="portal.branch.access"
      title="Branch Operations"
      subtitle="Account freeze/lien controls, cheque books, disputes, and maker-checker approvals"
    >
      <BranchOperationsConsole />
    </PortalShell>
  );
}
