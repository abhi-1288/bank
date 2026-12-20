export const instant = false;

import { PortalShell } from "@/components/layout/portal-shell";
import { ApprovalsConsole } from "@/components/head-office/approvals-console";

export default async function HeadOfficeApprovalsPage() {
  return (
    <PortalShell
      portal="HEAD_OFFICE"
      permission="portal.head_office.access"
      title="Approvals"
      subtitle="Maker-checker queue with SLA tracking and server-enforced self-approval blocking"
    >
      <ApprovalsConsole />
    </PortalShell>
  );
}
