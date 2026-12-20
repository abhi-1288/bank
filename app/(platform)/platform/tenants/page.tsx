export const instant = false;

import { PortalShell } from "@/components/layout/portal-shell";
import { TenantsConsole } from "@/components/platform/tenants-console";

export default async function TenantsPage() {
  return (
    <PortalShell
      portal="PLATFORM"
      permission="platform.tenant.read"
      title="Tenant Banks"
      subtitle="Provision banks, toggle status, and bootstrap Bank Administrators"
    >
      <TenantsConsole />
    </PortalShell>
  );
}
