export const instant = false;

import { PortalShell } from "@/components/layout/portal-shell";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { StatCard } from "@/components/ui/stat-card";
import { Alert } from "@/components/ui/feedback";
import { query } from "@/lib/db/pool";

export default async function PlatformHealthPage() {
  let ok = false;
  let checkedAt: string;
  try {
    const result = await query<{ ok: boolean; checked_at: Date }>("SELECT true AS ok, now() AS checked_at");
    ok = Boolean(result.rows[0]?.ok);
    checkedAt = new Date(result.rows[0]?.checked_at).toISOString();
  } catch {
    ok = false;
    checkedAt = new Date().toISOString();
  }
  return (
    <PortalShell portal="PLATFORM" permission="platform.health.read" title="System health" subtitle="Foundation service checks">
      <div className="space-y-6">
        {!ok ? <Alert tone="danger" title="Database unavailable">Check DATABASE_URL and that PostgreSQL is running.</Alert> : null}
        <div className="grid gap-4 sm:grid-cols-3">
          <StatCard label="PostgreSQL" value={ok ? "Connected" : "Down"} tone={ok ? "success" : "danger"} hint="Core system of record" />
          <StatCard label="Session store" value="PostgreSQL" hint="Server-side, revocable" />
          <StatCard label="Checked at" value={new Date(checkedAt).toLocaleTimeString("en-IN")} hint="Server clock (UTC-normalized)" />
        </div>
        <Card>
          <CardHeader title="API health" subtitle="Public endpoint: GET /api/health" />
          <CardBody className="text-sm text-muted">
            Returns <code className="rounded bg-surface2 px-1.5 py-0.5 text-xs">status: ok</code> when PostgreSQL is reachable,
            otherwise <code className="rounded bg-surface2 px-1.5 py-0.5 text-xs">503</code>.
          </CardBody>
        </Card>
      </div>
    </PortalShell>
  );
}
