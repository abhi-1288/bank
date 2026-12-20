export const instant = false;

import { PortalShell } from "@/components/layout/portal-shell";
import { PlatformConsole } from "@/components/platform/platform-console";

export default async function PlatformOverviewPage() {
  return (
    <PortalShell
      portal="PLATFORM"
      permission="portal.platform.access"
      title="Platform overview"
      subtitle="Multi-bank tenant control plane and infrastructure posture"
    >
      <PlatformConsole />
    </PortalShell>
  );
}
