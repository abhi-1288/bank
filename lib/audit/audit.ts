import "server-only";
import { query, withTenant } from "@/lib/db/pool";

export interface AuditInput {
  actorId: string | null;
  actorType: string;
  action: string;
  entityType?: string;
  entityId?: string;
  payload?: Record<string, unknown>;
}

export async function writePlatformAudit(
  input: AuditInput,
  client?: import("pg").PoolClient,
): Promise<void> {
  const run = (text: string, params: unknown[]) =>
    client ? client.query(text, params) : query(text, params);
  await run(
    `INSERT INTO platform.platform_audit_events
       (actor_id, actor_type, action, entity_type, entity_id, payload_json)
     VALUES ($1,$2,$3,$4,$5,$6::jsonb)`,
    [input.actorId, input.actorType, input.action, input.entityType ?? null, input.entityId ?? null, JSON.stringify(input.payload ?? {})],
  );
}

export async function writeTenantAudit(tenantId: string, input: AuditInput): Promise<void> {
  await withTenant(tenantId, (client) =>
    client.query(
      `INSERT INTO banking.audit_events
         (tenant_id, actor_type, actor_id, action, entity_type, entity_id, payload_json)
       VALUES ($1,$2,$3,$4,$5,$6,$7::jsonb)`,
      [tenantId, input.actorType, input.actorId, input.action, input.entityType ?? null, input.entityId ?? null, JSON.stringify(input.payload ?? {})],
    ),
  );
}
