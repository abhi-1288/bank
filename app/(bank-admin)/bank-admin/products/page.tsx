export const instant = false;

import { redirect } from "next/navigation";
import { requirePageSession } from "@/lib/auth/access";
import { PortalShell } from "@/components/layout/portal-shell";
import { getBankProductsAndNumbering } from "@/lib/bank-admin/config";
import { ProductsConsole } from "@/components/bank-admin/products-console";

export default async function BankAdminProductsPage() {
  const session = await requirePageSession("BANK_ADMIN");
  if (!session.tenantId) redirect("/bank-admin/setup");
  const { products } = await getBankProductsAndNumbering(session.tenantId);
  return (
    <PortalShell
      portal="BANK_ADMIN"
      permission="tenant.product.manage"
      title="Banking Products"
      subtitle="Live product catalog from PostgreSQL · editing scheduled for Phase C"
    >
      <ProductsConsole products={products} />
    </PortalShell>
  );
}
