export const instant = false;

import { PortalShell } from "@/components/layout/portal-shell";
import { NotificationsConsole } from "@/components/layout/notifications-console";

export default async function PlatformNotificationsPage() {
  return (
    <PortalShell
      portal="PLATFORM"
      permission="portal.platform.access"
      title="Notifications"
      subtitle="Live server-sent event feed for platform alerts"
    >
      <NotificationsConsole />
    </PortalShell>
  );
}
