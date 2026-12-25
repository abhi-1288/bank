export const instant = false;

import { PortalShell } from "@/components/layout/portal-shell";
import { BranchKycConsole } from "@/components/branch/branch-kyc-console";

export default async function BranchKycPage() {
  return (
    <PortalShell
      portal="BRANCH"
      permission="tenant.customer.verify"
      title="KYC Verification"
      subtitle="Review and approve or reject submitted customer KYC packets under maker-checker controls"
    >
      <BranchKycConsole />
    </PortalShell>
  );
}
