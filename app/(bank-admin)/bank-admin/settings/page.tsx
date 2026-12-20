export const instant = false;

import { redirect } from "next/navigation";
import { requirePageSession } from "@/lib/auth/access";
import { PortalShell } from "@/components/layout/portal-shell";
import { BankSettingsConsole } from "@/components/bank-admin/settings-console";

export default async function BankAdminSettingsPage() {
  const session = await requirePageSession("BANK_ADMIN");
  if (!session.tenantId) redirect("/bank-admin/setup");
  return (
    <PortalShell
      portal="BANK_ADMIN"
      permission="portal.bank_admin.access"
      title="Numbering & Workflow Rules"
      subtitle="Configure account-number format versions and maker-checker SLA rules"
    >
      <BankSettingsConsole />
    </PortalShell>
  );
}
