import "server-only";
import type { PoolClient } from "pg";
import { query, withTenant } from "@/lib/db/pool";

export interface AuditActor {
  actorId: string | null;
  actorName: string;
}

export type AuditRange = "today" | "7d" | "older";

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
  actorType: "EMPLOYEE" | "CUSTOMER" = "EMPLOYEE",
): Promise<void> {
  await client.query(
    `INSERT INTO banking.audit_events
       (tenant_id, actor_type, actor_id, action, entity_type, entity_id, payload_json)
     VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb)`,
    [
      tenantId,
      actorType,
      actor.actorId,
      action,
      entityType,
      entityId,
      JSON.stringify({ ...payload, actorName: actor.actorName }),
    ],
  );
}

function rangeWhere(range: AuditRange): { sql: string; params: unknown[] } {
  if (range === "today") {
    return { sql: `AND created_at >= date_trunc('day', now())`, params: [] };
  }
  if (range === "7d") {
    return { sql: `AND created_at >= now() - interval '7 days'`, params: [] };
  }
  // older than 7 days
  return { sql: `AND created_at < now() - interval '7 days'`, params: [] };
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

export async function readAuditLogPage(
  tenantId: string,
  options: { limit?: number; offset?: number; actionPrefix?: string; range?: AuditRange } = {},
) {
  const limit = Math.min(Math.max(options.limit ?? 15, 1), 100);
  const offset = Math.max(options.offset ?? 0, 0);
  const range = options.range ?? "today";
  const rangeClause = rangeWhere(range);

  return withTenant(tenantId, async (client) => {
    const where = `WHERE tenant_id = $1
          AND ($2::text IS NULL OR action LIKE $2 || '%')
          ${rangeClause.sql}`;
    const baseParams: unknown[] = [tenantId, options.actionPrefix ?? null, ...rangeClause.params];

    const [countRes, result] = await Promise.all([
      client.query<{ total: string }>(`SELECT count(*)::text AS total FROM banking.audit_events ${where}`, baseParams),
      client.query<{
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
          ${where}
          ORDER BY created_at DESC
          LIMIT $${baseParams.length + 1} OFFSET $${baseParams.length + 2}`,
        [...baseParams, limit, offset],
      ),
    ]);

    // Resolve branch IDs to names for display (entity or any branch* payload field)
    const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
    const branchIds = new Set<string>();
    for (const row of result.rows) {
      if (row.entity_id && uuidRe.test(row.entity_id)) branchIds.add(row.entity_id);
      for (const [key, value] of Object.entries(row.payload_json ?? {})) {
        if (/branch/i.test(key) && typeof value === "string" && uuidRe.test(value)) branchIds.add(value);
      }
    }
    const branchMap: Record<string, { name: string; code: string }> = {};
    if (branchIds.size > 0) {
      const ids = Array.from(branchIds);
      const branches = await client.query<{ branch_id: string; name: string; branch_code: string }>(
        `SELECT branch_id, name, branch_code FROM banking.branches WHERE tenant_id = $1 AND branch_id = ANY($2::uuid[])`,
        [tenantId, ids],
      );
      for (const b of branches.rows) {
        branchMap[b.branch_id] = { name: b.name, code: b.branch_code };
      }
    }

    return {
      items: result.rows.map((row) => ({
        id: row.event_id,
        actorId: row.actor_id,
        actorName: typeof row.payload_json?.actorName === "string" ? row.payload_json.actorName : null,
        action: row.action,
        entityType: row.entity_type,
        entityId: row.entity_id,
        payload: row.payload_json,
        createdAt: row.created_at.toISOString(),
      })),
      total: Number(countRes.rows[0]?.total ?? 0),
      page: Math.floor(offset / limit) + 1,
      pageSize: limit,
      branchMap,
    };
  });
}

export async function purgeAuditEventsOlderThan7Days(tenantId: string) {
  return withTenant(tenantId, async (client) => {
    const res = await client.query<{ event_id: string }>(
      `DELETE FROM banking.audit_events
        WHERE tenant_id = $1 AND created_at < now() - interval '7 days'
        RETURNING event_id`,
      [tenantId],
    );
    return { deleted: res.rowCount ?? 0 };
  });
}

/** Reads platform-level tenant metadata (not RLS-scoped). */
export async function getTenantMetadata(tenantId: string) {
  return query<{ tenant_id: string; tenant_code: string; display_name: string; legal_name: string; status: string }>(
    `SELECT tenant_id, tenant_code, display_name, legal_name, status FROM platform.tenants WHERE tenant_id = $1`,
    [tenantId],
  ).then((r) => r.rows[0] ?? null);
}
