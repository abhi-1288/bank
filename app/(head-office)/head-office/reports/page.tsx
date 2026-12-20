export const instant = false;

import { PortalShell } from "@/components/layout/portal-shell";
import { ReportsConsole } from "@/components/head-office/reports-compliance";

export default async function HeadOfficeReportsPage() {
  return (
    <PortalShell
      portal="HEAD_OFFICE"
      permission="reports.view"
      title="Reports"
      subtitle="MIS summaries, deposit/loan analytics, CSV export, and print-ready views"
    >
      <ReportsConsole />
    </PortalShell>
  );
}
