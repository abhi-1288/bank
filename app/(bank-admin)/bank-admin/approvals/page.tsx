export const instant = false;

import { redirect } from "next/navigation";
import { requirePageSession } from "@/lib/auth/access";
import { PortalShell } from "@/components/layout/portal-shell";
import { BankAdminApprovalsConsole } from "@/components/bank-admin/approvals-console";

export default async function BankAdminApprovalsPage() {
  const session = await requirePageSession("BANK_ADMIN");
  if (!session.tenantId) redirect("/bank-admin/setup");
  return (
    <PortalShell
      portal="BANK_ADMIN"
      permission="tenant.workflow.manage"
      title="Approval Center"
      subtitle="Maker-checker decisions · live tenant-wide queue"
    >
      <BankAdminApprovalsConsole />
    </PortalShell>
  );
}
