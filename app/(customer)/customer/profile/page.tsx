export const instant = false;

import { requirePageSession } from "@/lib/auth/access";
import { PortalShell } from "@/components/layout/portal-shell";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Alert } from "@/components/ui/feedback";
import { StatusBadge } from "@/components/ui/badge";
import { getCustomerProfile } from "@/lib/queries/overview";
import { maskEmail } from "@/lib/utils";

export default async function CustomerProfilePage() {
  const session = await requirePageSession("CUSTOMER");
  let profile: Record<string, unknown> | null = null;
  let dbError = false;
  try {
    profile = await getCustomerProfile(session.tenantId!, session.userId!);
  } catch {
    dbError = true;
  }

  const fields = profile
    ? [
        { label: "Customer number", value: String(profile.customer_no) },
        { label: "Full name", value: String(profile.full_name) },
        { label: "Type", value: String(profile.customer_type) },
        { label: "Status", value: <StatusBadge status={String(profile.status)} /> },
        { label: "Email", value: maskEmail(session.email) },
        { label: "Home branch", value: profile.branch ? `${String(profile.branch)} (${String(profile.branch_code)})` : "—" },
        { label: "Tenant", value: session.tenantName ?? "—" },
        { label: "Data classification", value: profile.is_synthetic ? "SYNTHETIC" : "Verify before use" },
      ]
    : [];

  return (
    <PortalShell portal="CUSTOMER" permission="portal.customer.access" title="My profile" subtitle="Identity recorded for this tenant">
      <Card>
        <CardHeader title="Customer identity" subtitle="Sensitive identifiers are masked by default" />
        <CardBody>
          {dbError || !profile ? <Alert tone="warning" title="Profile unavailable">Run the migration and seed scripts, or sign in with a synthetic customer identity.</Alert> : null}
          {fields.length ? (
            <dl className="grid gap-x-8 gap-y-5 sm:grid-cols-2">
              {fields.map((field) => (
                <div key={field.label} className="border-b border-line pb-3">
                  <dt className="text-[11px] font-semibold uppercase tracking-wide text-muted">{field.label}</dt>
                  <dd className="mt-1.5 text-sm font-medium text-ink">{field.value}</dd>
                </div>
              ))}
            </dl>
          ) : null}
        </CardBody>
      </Card>
    </PortalShell>
  );
}
