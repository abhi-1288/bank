export const instant = false;

import { redirect } from "next/navigation";
import { requirePageSession } from "@/lib/auth/access";
import { PortalShell } from "@/components/layout/portal-shell";
import { BankAdminOverview } from "@/components/bank-admin/bank-admin-overview";

export default async function BankAdminPage() {
  const session = await requirePageSession("BANK_ADMIN");
  if (!session.tenantId) redirect("/bank-admin/setup");
  return (
    <PortalShell
      portal="BANK_ADMIN"
      permission="portal.bank_admin.access"
      title="Bank Admin overview"
      subtitle="Branding, products, account numbering, and governance rules"
    >
      <BankAdminOverview />
    </PortalShell>
  );
}
