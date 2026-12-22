import "server-only";
import type { PoolClient } from "pg";
import { query, withTenant } from "@/lib/db/pool";

export interface AuditActor {
  actorId: string | null;
  actorName: string;
}

export function auditActor(session: {
  userId?: string | null;
  sessionId?: string;
  displayName?: string;
  email?: string;
}): AuditActor {
  return {
    actorId: session.userId ?? null,
    actorName: session.displayName || session.email || "Unknown actor",
  };
}

export async function writeAuditEvent(
  client: PoolClient,
  tenantId: string,
  actor: AuditActor,
  action: string,
  entityType: string,
  entityId: string,
  payload: Record<string, unknown> = {},
): Promise<void> {
  await client.query(
    `INSERT INTO banking.audit_events
       (tenant_id, actor_type, actor_id, action, entity_type, entity_id, payload_json)
     VALUES ($1, 'EMPLOYEE', $2, $3, $4, $5, $6::jsonb)`,
    [tenantId, actor.actorId, action, entityType, entityId, JSON.stringify({ ...payload, actorName: actor.actorName })],
  );
}

export async function readAuditEvents(
  tenantId: string,
  options: { limit?: number; actionPrefix?: string; entityType?: string } = {},
) {
  const limit = Math.min(Math.max(options.limit ?? 25, 1), 100);
  return withTenant(tenantId, async (client) => {
    const result = await client.query<{
      event_id: string;
      actor_id: string | null;
      action: string;
      entity_type: string | null;
      entity_id: string | null;
      payload_json: Record<string, unknown>;
      created_at: Date;
    }>(
      `SELECT event_id, actor_id, action, entity_type, entity_id, payload_json, created_at
         FROM banking.audit_events
        WHERE tenant_id = $1
          AND ($2::text IS NULL OR action LIKE $2 || '%')
          AND ($3::text IS NULL OR entity_type = $3)
        ORDER BY created_at DESC
        LIMIT $4`,
      [tenantId, options.actionPrefix ?? null, options.entityType ?? null, limit],
    );
    return result.rows.map((row) => ({
      id: row.event_id,
      actorId: row.actor_id,
      actorName: typeof row.payload_json?.actorName === "string" ? row.payload_json.actorName : null,
      action: row.action,
      entityType: row.entity_type,
      entityId: row.entity_id,
      payload: row.payload_json,
      createdAt: row.created_at.toISOString(),
    }));
  });
}

/** Reads platform-level tenant metadata (not RLS-scoped). */
export async function getTenantMetadata(tenantId: string) {
  return query<{ tenant_id: string; tenant_code: string; display_name: string; legal_name: string; status: string }>(
    `SELECT tenant_id, tenant_code, display_name, legal_name, status FROM platform.tenants WHERE tenant_id = $1`,
    [tenantId],
  ).then((r) => r.rows[0] ?? null);
}
