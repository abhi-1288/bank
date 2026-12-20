export const instant = false;

import { PortalShell } from "@/components/layout/portal-shell";
import { HeadOfficeOverview } from "@/components/head-office/ho-overview";

export default async function HeadOfficeHomePage() {
  return (
    <PortalShell
      portal="HEAD_OFFICE"
      permission="portal.head_office.access"
      title="Head Office"
      subtitle="Bank-wide deposits, lending, liquidity, approvals, and branch operations"
    >
      <HeadOfficeOverview />
    </PortalShell>
  );
}
