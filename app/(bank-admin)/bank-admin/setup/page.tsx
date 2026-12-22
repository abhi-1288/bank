export const instant = false;

import { redirect } from "next/navigation";
import { requirePageSession } from "@/lib/auth/access";
import { BankSetupWizard } from "@/components/bank-admin/bank-setup-wizard";

export default async function BankSetupPage() {
  const session = await requirePageSession();
  if (session.kind !== "PLATFORM") redirect("/bank-admin");
  if (session.tenantId) {
    redirect("/bank-admin");
  }
  return (
    <main className="min-h-screen bg-canvas">
      <BankSetupWizard ownerName={session.displayName} ownerContact={session.email} />
    </main>
  );
}
