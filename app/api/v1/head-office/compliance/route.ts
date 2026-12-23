import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { authorizeApi } from "@/lib/auth/access";
import { withTenant } from "@/lib/db/pool";
import { auditActor, writeAuditEvent } from "@/lib/bank-admin/audit";
import { badRequest, notFound, validationErrors } from "@/lib/http/problem";
import { serviceErrorResponse } from "@/lib/http/service-error";

const resolveAlertSchema = z.object({
  alertId: z.string().uuid(),
  status: z.enum(["INVESTIGATING", "RESOLVED", "FALSE_POSITIVE"]),
});

export async function GET(request: NextRequest) {
  const auth = await authorizeApi(request, ["audit.read", "reports.view"]);
  if (auth.error) return auth.error;
  const tenantId = auth.session.tenantId;
  if (!tenantId) return serviceErrorResponse(new Error("TENANT_REQUIRED"), "Compliance data unavailable");

  try {
    const payload = await withTenant(tenantId, async (client) => {
      const [alerts, circulars, audits, kycStats] = await Promise.all([
        client.query<{
          id: string;
          severity: string;
          rule: string;
          summary: string;
          status: string;
          detected_at: Date;
        }>(
          `SELECT id, severity, rule, summary, status, detected_at
             FROM public.fraud_alerts
            WHERE tenant_id = $1
            ORDER BY detected_at DESC
            LIMIT 50`,
          [tenantId],
        ),
        client.query<{
          id: string;
          code: string;
          title: string;
          category: string;
          published_at: Date;
        }>(
          `SELECT id, code, title, category, published_at
             FROM public.circulars
            WHERE tenant_id = $1
            ORDER BY published_at DESC
            LIMIT 25`,
          [tenantId],
        ),
        client.query<{
          event_id: string;
          action: string;
          entity_type: string | null;
          entity_id: string | null;
          payload_json: Record<string, unknown>;
          created_at: Date;
        }>(
          `SELECT event_id, action, entity_type, entity_id, payload_json, created_at
             FROM banking.audit_events
            WHERE tenant_id = $1
            ORDER BY created_at DESC
            LIMIT 50`,
          [tenantId],
        ),
        client.query<{ status: string; count: string }>(
          `SELECT status, count(*)::text AS count
             FROM banking.customers
            WHERE tenant_id = $1 AND coalesce(is_synthetic, false) = false
            GROUP BY status`,
          [tenantId],
        ),
      ]);

      return {
        fraudAlerts: alerts.rows.map((a) => ({
          id: a.id,
          severity: a.severity,
          rule: a.rule,
          summary: a.summary,
          status: a.status,
          detectedAt: a.detected_at instanceof Date ? a.detected_at.toISOString() : String(a.detected_at),
        })),
        circulars: circulars.rows.map((c) => ({
          id: c.id,
          code: c.code,
          title: c.title,
          category: c.category,
          publishedAt: c.published_at instanceof Date ? c.published_at.toISOString() : String(c.published_at),
        })),
        audits: audits.rows.map((a) => ({
          id: a.event_id,
          action: a.action,
          entityType: a.entity_type,
          entityId: a.entity_id,
          actorName: typeof a.payload_json?.actorName === "string" ? a.payload_json.actorName : "System",
          createdAt: a.created_at instanceof Date ? a.created_at.toISOString() : String(a.created_at),
        })),
        kycBreakdown: kycStats.rows.map((r) => ({ status: r.status, count: Number(r.count) })),
      };
    });
    return NextResponse.json(payload);
  } catch (error) {
    return serviceErrorResponse(error, "Unable to load compliance and risk data");
  }
}

export async function PATCH(request: NextRequest) {
  const auth = await authorizeApi(request, "audit.read");
  if (auth.error) return auth.error;
  const tenantId = auth.session.tenantId;
  if (!tenantId) return serviceErrorResponse(new Error("TENANT_REQUIRED"), "Compliance update unavailable");

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return badRequest("Request body must be valid JSON.");
  }
  const parsed = resolveAlertSchema.safeParse(body);
  if (!parsed.success) {
    return badRequest("Invalid fraud alert update payload.", validationErrors(parsed.error.issues));
  }

  const actor = auditActor(auth.session);
  try {
    const updated = await withTenant(tenantId, async (client) => {
      const res = await client.query<{ id: string; status: string }>(
        `UPDATE public.fraud_alerts
            SET status = $3
          WHERE tenant_id = $1 AND id = $2
          RETURNING id, status`,
        [tenantId, parsed.data.alertId, parsed.data.status],
      );
      if (!res.rows[0]) return null;
      await writeAuditEvent(client, tenantId, actor, "COMPLIANCE.ALERT_UPDATED", "FRAUD_ALERT", res.rows[0].id, {
        status: parsed.data.status,
      });
      return res.rows[0];
    });
    if (!updated) return notFound("Fraud alert not found.");
    return NextResponse.json({ ok: true, alert: updated });
  } catch (error) {
    return serviceErrorResponse(error, "Unable to update fraud alert");
  }
}
