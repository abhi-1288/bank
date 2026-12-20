export const instant = false;

import { PortalShell } from "@/components/layout/portal-shell";
import { BranchCashConsole } from "@/components/branch/branch-cash-console";

export default async function BranchCashPage() {
  return (
    <PortalShell
      portal="BRANCH"
      permission="tenant.cash.manage"
      title="Teller & Cash Management"
      subtitle="Branch day open/close, cash deposit/withdrawal, and denomination reconciliation"
    >
      <BranchCashConsole />
    </PortalShell>
  );
}
