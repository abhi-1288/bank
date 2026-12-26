export const instant = false;

import { PortalShell } from "@/components/layout/portal-shell";
import { NotificationsConsole } from "@/components/layout/notifications-console";

export default async function CustomerNotificationsPage() {
  return (
    <PortalShell
      portal="CUSTOMER"
      permission="portal.customer.access"
      title="Notifications"
      subtitle="Live server-sent event feed for account alerts"
    >
      <NotificationsConsole />
    </PortalShell>
  );
}
