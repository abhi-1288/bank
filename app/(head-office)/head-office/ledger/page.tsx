export const instant = false;

import { PortalShell } from "@/components/layout/portal-shell";
import { LedgerConsole } from "@/components/head-office/ledger-console";

export default async function HeadOfficeLedgerPage() {
  return (
    <PortalShell
      portal="HEAD_OFFICE"
      permission="reports.view"
      title="General Ledger"
      subtitle="Double-entry chart of accounts, balanced journals, and compensating reversals"
    >
      <LedgerConsole />
    </PortalShell>
  );
}
