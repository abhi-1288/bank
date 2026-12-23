import { NextRequest, NextResponse } from "next/server";
import { authorizeApi } from "@/lib/auth/access";
import { query } from "@/lib/db/pool";
import { serviceErrorResponse } from "@/lib/http/service-error";
import { checkPostgresStatus } from "@/lib/db/repositories/core-banking";

export async function GET(request: NextRequest) {
  const auth = await authorizeApi(request, "platform.tenant.read");
  if (auth.error) return auth.error;

  try {
    const dbStatus = await checkPostgresStatus();
    if (!dbStatus.postgresConnected) {
      return NextResponse.json(
        {
          code: "DATABASE_UNAVAILABLE",
          title: "Database unavailable",
          detail: dbStatus.detail,
        },
        { status: 503 },
      );
    }

    const [tenantStats, tenants, auditRes, userStats] = await Promise.all([
      query<{ total: string; active: string; suspended: string; provisioning: string }>(
        `SELECT
           count(*)::text AS total,
           count(*) FILTER (WHERE status = 'ACTIVE')::text AS active,
           count(*) FILTER (WHERE status = 'SUSPENDED')::text AS suspended,
           count(*) FILTER (WHERE status = 'PROVISIONING')::text AS provisioning
         FROM platform.tenants`,
      ),
      query<{
        tenant_id: string;
        tenant_code: string;
        display_name: string;
        legal_name: string;
        status: string;
        default_currency: string;
        timezone: string;
        created_at: Date;
      }>(
        `SELECT tenant_id, tenant_code, display_name, legal_name, status, default_currency, timezone, created_at
           FROM platform.tenants
          ORDER BY created_at DESC
          LIMIT 50`,
      ),
      query<{
        event_id: string;
        tenant_id: string | null;
        action: string;
        entity_type: string | null;
        entity_id: string | null;
        created_at: Date;
      }>(
        `SELECT event_id, tenant_id, action, entity_type, entity_id, created_at
           FROM banking.audit_events
          ORDER BY created_at DESC
          LIMIT 25`,
      ).catch(() => ({ rows: [] })),
      query<{ users_total: string }>(
        `SELECT count(*)::text AS users_total FROM banking.users`,
      ).catch(() => ({ rows: [{ users_total: "0" }] })),
    ]);

    const t = tenantStats.rows[0];
    return NextResponse.json({
      stats: {
        totalTenants: Number(t?.total ?? 0),
        activeTenants: Number(t?.active ?? 0),
        suspendedTenants: Number(t?.suspended ?? 0),
        provisioningTenants: Number(t?.provisioning ?? 0),
        totalUsers: Number(userStats.rows[0]?.users_total ?? 0),
      },
      database: dbStatus,
      tenants: tenants.rows.map((row) => ({
        id: row.tenant_id,
        tenantCode: row.tenant_code,
        displayName: row.display_name,
        legalName: row.legal_name,
        status: row.status,
        currency: row.default_currency,
        timezone: row.timezone,
        createdAt: row.created_at instanceof Date ? row.created_at.toISOString() : String(row.created_at),
      })),
      recentAudits: auditRes.rows.map((row) => ({
        id: row.event_id,
        tenantId: row.tenant_id,
        action: row.action,
        entityType: row.entity_type,
        entityId: row.entity_id,
        createdAt: row.created_at instanceof Date ? row.created_at.toISOString() : String(row.created_at),
      })),
      generatedAt: new Date().toISOString(),
    });
  } catch (error) {
    return serviceErrorResponse(error, "Unable to load platform overview");
  }
}
