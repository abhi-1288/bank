export const instant = false;

import { PortalShell } from "@/components/layout/portal-shell";
import { BranchesConsole } from "@/components/head-office/branches-console";

export default async function HeadOfficeBranchesPage() {
  return (
    <PortalShell
      portal="HEAD_OFFICE"
      permission="tenant.branch.read"
      title="Branches & IFSC"
      subtitle="Branch directory, IFSC/MICR assignment, day status, and vault balances"
    >
      <BranchesConsole />
    </PortalShell>
  );
}
