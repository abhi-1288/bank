export const instant = false;

import { redirect } from "next/navigation";
import { requirePageSession } from "@/lib/auth/access";
import { PortalShell } from "@/components/layout/portal-shell";
import { ProductsConsole } from "@/components/bank-admin/products-console";

export default async function BankAdminProductsPage() {
  const session = await requirePageSession("BANK_ADMIN");
  if (!session.tenantId) redirect("/bank-admin/setup");
  return (
    <PortalShell
      portal="BANK_ADMIN"
      permission="portal.bank_admin.access"
      title="Banking Products"
      subtitle="Versioned Deposit, Lending, Card, and Ancillary product catalog"
    >
      <ProductsConsole />
    </PortalShell>
  );
}
