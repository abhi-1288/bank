export const instant = false;

import { Suspense } from "react";
import { PortalShell } from "@/components/layout/portal-shell";
import { AccountOpeningWizard } from "@/components/customers/account-opening-wizard";
import { PortalLoadingSkeleton } from "@/components/ui/portal-data-state";

export default async function BranchAccountOpeningPage() {
  return (
    <PortalShell
      portal="BRANCH"
      permission="tenant.account.create"
      title="Account Opening"
      subtitle="Open Savings, Current, Salary, FD, RD, or configured accounts for existing KYC-approved branch customers"
    >
      <Suspense fallback={<PortalLoadingSkeleton cards={0} rows={5} />}>
        <AccountOpeningWizard />
      </Suspense>
    </PortalShell>
  );
}
