export const instant = false;

import { PortalShell } from "@/components/layout/portal-shell";
import { NotificationsConsole } from "@/components/layout/notifications-console";

export default async function HeadOfficeNotificationsPage() {
  return (
    <PortalShell
      portal="HEAD_OFFICE"
      permission="portal.head_office.access"
      title="Notifications"
      subtitle="Live server-sent event feed for approvals, KYC, and service requests"
    >
      <NotificationsConsole />
    </PortalShell>
  );
}
