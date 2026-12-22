export const instant = false;

import { redirect } from "next/navigation";
import { requirePageSession } from "@/lib/auth/access";
import { PortalShell } from "@/components/layout/portal-shell";
import { getBankAccessControl } from "@/lib/bank-admin/config";
import { AccessControl } from "@/components/bank-admin/access-control";

export default async function BankAdminAccessPage() {
  const session = await requirePageSession("BANK_ADMIN");
  if (!session.tenantId) redirect("/bank-admin/setup");
  const { roles } = await getBankAccessControl(session.tenantId);
  return (
    <PortalShell
      portal="BANK_ADMIN"
      permission="tenant.role.read"
      title="Roles & Access"
      subtitle="Tenant RBAC roles and effective permissions from PostgreSQL"
    >
      <AccessControl roles={roles} />
    </PortalShell>
  );
}
