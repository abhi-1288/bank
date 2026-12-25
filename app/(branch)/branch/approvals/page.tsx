export const instant = false;

import { requirePagePermission } from "@/lib/auth/access";
import { PortalShell } from "@/components/layout/portal-shell";
import { BranchApprovalsConsole } from "@/components/branch/branch-approvals-console";

export default async function BranchApprovalsPage() {
  const { permissions } = await requirePagePermission("portal.branch.access");
  return (
    <PortalShell
      portal="BRANCH"
      permission="portal.branch.access"
      title="Approval Tracking"
      subtitle="Monitor maker-checker KYC verification and account opening requests for your branch"
    >
      <BranchApprovalsConsole permissions={permissions} />
    </PortalShell>
  );
}
