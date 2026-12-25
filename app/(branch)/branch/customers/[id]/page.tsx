export const instant = false;

import { redirect } from "next/navigation";
import { requirePagePermission } from "@/lib/auth/access";
import { PortalShell } from "@/components/layout/portal-shell";
import { Customer360View } from "@/components/customers/customer-360-view";
import { uuidSchema } from "@/lib/validation";

export default async function BranchCustomer360Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!uuidSchema.safeParse(id).success) {
    redirect("/branch/customers");
  }
  const { permissions } = await requirePagePermission("tenant.customer.read");

  return (
    <PortalShell
      portal="BRANCH"
      permission="tenant.customer.read"
      title="Customer 360"
      subtitle="Complete customer profile, KYC status, signature specimen, linked accounts, deposits, loans, cards, and audit trail"
    >
      <Customer360View
        customerId={id}
        mode="BRANCH"
        permissions={permissions}
        backHref="/branch/customers"
      />
    </PortalShell>
  );
}
