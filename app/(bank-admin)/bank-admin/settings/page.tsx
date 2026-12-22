export const instant = false;

import { redirect } from "next/navigation";
import { requirePageSession } from "@/lib/auth/access";
import { PortalShell } from "@/components/layout/portal-shell";
import { getBankProductsAndNumbering } from "@/lib/bank-admin/config";
import { BankSettingsConsole } from "@/components/bank-admin/settings-console";

export default async function BankAdminSettingsPage() {
  const session = await requirePageSession("BANK_ADMIN");
  if (!session.tenantId) redirect("/bank-admin/setup");
  const { numbering } = await getBankProductsAndNumbering(session.tenantId);
  return (
    <PortalShell
      portal="BANK_ADMIN"
      permission="tenant.workflow.manage"
      title="Numbering & Workflow Rules"
      subtitle="Active account-number format from PostgreSQL · editing scheduled for Phase C"
    >
      <BankSettingsConsole numbering={numbering} />
    </PortalShell>
  );
}
