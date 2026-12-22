export const instant = false;

import { redirect } from "next/navigation";
import { loadPermissions, requirePageSession } from "@/lib/auth/access";
import { withTenant } from "@/lib/db/pool";
import { PortalShell } from "@/components/layout/portal-shell";
import { ImplementationStatus } from "@/components/bank-admin/implementation-status";

export default async function BankAdminCustomersPage() {
  const session = await requirePageSession("BANK_ADMIN");
  if (!session.tenantId) redirect("/bank-admin/setup");
  const tenantId = session.tenantId;
  const counts = await withTenant(tenantId, async (client) => {
    const res = await client.query<{ total: string; kyc_pending: string; verified: string }>(
      `SELECT
         count(*) AS total,
         count(*) FILTER (WHERE status = 'KYC_PENDING') AS kyc_pending,
         count(*) FILTER (WHERE status = 'ACTIVE') AS verified
       FROM banking.customers WHERE tenant_id = $1 AND is_synthetic = false`,
      [tenantId],
    );
    return res.rows[0];
  });
  return (
    <PortalShell
      portal="BANK_ADMIN"
      permission="tenant.customer.read"
      title="Customers"
      subtitle="Customer 360 and onboarding · Phase B"
    >
      <ImplementationStatus
        title="Customer management & Customer 360"
        phase="Phase B"
        description="Customer onboarding, document verification, KYC approval, and Customer 360 views are partially implemented. Customer creation API is available; full 360 view UI coming in subsequent patch."
        capabilities={[
          "Customer onboarding with branch assignment and identity creation",
          "KYC document upload, verification checklist, and maker-checker approval",
          "Customer 360 profile with accounts, deposits, loans, and cards",
          "Customer status management and risk classification",
        ]}
        metrics={[
          { label: "Real customers", value: Number(counts.total) },
          { label: "KYC pending", value: Number(counts.kyc_pending) },
          { label: "Verified / active", value: Number(counts.verified) },
        ]}
      />
    </PortalShell>
  );
}
