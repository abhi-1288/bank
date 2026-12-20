export const instant = false;

import { PortalShell } from "@/components/layout/portal-shell";
import { ComplianceConsole } from "@/components/head-office/reports-compliance";

export default async function HeadOfficeCompliancePage() {
  return (
    <PortalShell
      portal="HEAD_OFFICE"
      permission="audit.read"
      title="Compliance & Risk"
      subtitle="Internal circulars, AML/fraud alert review queue, and immutable audit trail"
    >
      <ComplianceConsole />
    </PortalShell>
  );
}
