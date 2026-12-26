export const instant = false;

import { redirect } from "next/navigation";
import { requirePageSession } from "@/lib/auth/access";
import { PortalShell } from "@/components/layout/portal-shell";
import { getBankAuditLog } from "@/lib/bank-admin/config";
import { AuditLog } from "@/components/bank-admin/audit-log";

export default async function BankAdminAuditPage() {
  const session = await requirePageSession("BANK_ADMIN");
  if (!session.tenantId) redirect("/bank-admin/setup");
  const audit = await getBankAuditLog(session.tenantId);
  return (
    <PortalShell
      portal="BANK_ADMIN"
      permission="audit.read"
      title="Audit Log"
      subtitle="Tenant-scoped operational and identity audit events from PostgreSQL"
    >
      <AuditLog initial={{ ...audit, range: "today" }} />
    </PortalShell>
  );
}
