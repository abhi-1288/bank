export const instant = false;

import Link from "next/link";
import { Building2, CircleCheck, UserRound } from "lucide-react";
import { requirePageSession } from "@/lib/auth/access";
import { PortalShell } from "@/components/layout/portal-shell";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { StatCard } from "@/components/ui/stat-card";
import { Alert } from "@/components/ui/feedback";
import { Button } from "@/components/ui/button";
import { getCustomerProfile } from "@/lib/queries/overview";

export default async function CustomerOverviewPage() {
  const session = await requirePageSession("CUSTOMER");
  let profile: Record<string, unknown> | null = null;
  try {
    profile = await getCustomerProfile(session.tenantId!, session.userId!);
  } catch {
    profile = null;
  }

  return (
    <PortalShell portal="CUSTOMER" permission="portal.customer.access" title="Welcome back" subtitle={session.tenantName ?? "Customer banking"}>
      <div className="space-y-6">
        <Alert tone="info" title="Foundation phase">
          Identity is ready. Accounts, balances and payments arrive with the ledger phase — no simulated transactions.
        </Alert>
        <div className="grid gap-4 sm:grid-cols-3">
          <StatCard label="Customer" value={profile ? String(profile.customer_no) : "—"} icon={<UserRound className="size-5" />} hint="You" />
          <StatCard label="Status" value={profile ? String(profile.status) : "—"} tone="success" icon={<CircleCheck className="size-5" />} />
          <StatCard label="Bank" value={session.tenantName ?? "—"} tone="brand" icon={<Building2 className="size-5" />} hint={session.tenantCode ?? undefined} />
        </div>
        <Card>
          <CardHeader title="Your workspace" subtitle="Profile and security are available now" />
          <CardBody>
            <Link href="/customer/profile"><Button variant="secondary" size="sm">View my profile</Button></Link>
          </CardBody>
        </Card>
      </div>
    </PortalShell>
  );
}
