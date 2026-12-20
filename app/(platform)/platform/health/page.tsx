export const instant = false;

import { PortalShell } from "@/components/layout/portal-shell";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { StatCard } from "@/components/ui/stat-card";
import { Alert } from "@/components/ui/feedback";
import { query } from "@/lib/db/pool";

export default async function PlatformHealthPage() {
  let pgOk = false;
  let checkedAt: string;
  try {
    const result = await query<{ ok: boolean; checked_at: Date }>("SELECT true AS ok, now() AS checked_at");
    pgOk = Boolean(result.rows[0]?.ok);
    checkedAt = new Date(result.rows[0]?.checked_at).toISOString();
  } catch {
    pgOk = false;
    checkedAt = new Date().toISOString();
  }
  return (
    <PortalShell
      portal="PLATFORM"
      permission="platform.health.read"
      title="System health"
      subtitle="Runtime connectivity, database status, and sandbox adapter state"
    >
      <div className="space-y-6">
        {!pgOk ? (
          <Alert tone="warning" title="PostgreSQL unreachable — Sandbox Engine active">
            External PostgreSQL returned a connection error. The app is running on the server-side modular monolith Sandbox Engine with double-entry ledger, tenant isolation, and HMAC-signed sessions.
          </Alert>
        ) : null}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            label="PostgreSQL"
            value={pgOk ? "Connected" : "Offline"}
            tone={pgOk ? "success" : "warning"}
            hint="Optional external system of record"
          />
          <StatCard label="Sandbox Engine" value="Active" tone="success" hint="Integer-paise double-entry store" />
          <StatCard label="Payment Rails" value="Sandbox" hint="UPI / NEFT / RTGS / IMPS / FASTag" />
          <StatCard
            label="Checked at"
            value={new Date(checkedAt).toLocaleTimeString("en-IN")}
            hint="Server clock (UTC-normalized)"
          />
        </div>
        <Card>
          <CardHeader title="API health & OpenAPI" subtitle="Public endpoints: GET /api/health and GET /api/v1/openapi" />
          <CardBody className="space-y-2 text-sm text-muted">
            <p>
              <code className="rounded bg-surface2 px-1.5 py-0.5 text-xs">GET /api/health</code> reports live PostgreSQL reachability.
            </p>
            <p>
              <code className="rounded bg-surface2 px-1.5 py-0.5 text-xs">GET /api/v1/openapi</code> serves the OpenAPI 3.1 contract for all portals and banking operations.
            </p>
          </CardBody>
        </Card>
      </div>
    </PortalShell>
  );
}
