export const instant = false;

import { PortalShell } from "@/components/layout/portal-shell";
import { NotificationsConsole } from "@/components/layout/notifications-console";

export default async function BankAdminNotificationsPage() {
  return (
    <PortalShell
      portal="BANK_ADMIN"
      permission="portal.bank_admin.access"
      title="Notifications"
      subtitle="Live server-sent event feed for approvals, KYC, and service requests"
    >
      <NotificationsConsole />
    </PortalShell>
  );
}
