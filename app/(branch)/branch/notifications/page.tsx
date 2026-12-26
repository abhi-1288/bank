export const instant = false;

import { PortalShell } from "@/components/layout/portal-shell";
import { NotificationsConsole } from "@/components/layout/notifications-console";

export default async function BranchNotificationsPage() {
  return (
    <PortalShell
      portal="BRANCH"
      permission="portal.branch.access"
      title="Notifications"
      subtitle="Live server-sent event feed for branch approvals, KYC, and service requests"
    >
      <NotificationsConsole />
    </PortalShell>
  );
}
