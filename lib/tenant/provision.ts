import "server-only";
import type { PoolClient } from "pg";
import { getPool, withTenant } from "@/lib/db/pool";
import { PERMISSION_CATALOG, ROLE_TEMPLATES } from "@/lib/rbac/permissions";
import { ensureOrgCatalog } from "@/lib/tenant/org-catalog";
import type { Tenant } from "@/lib/tenant/resolve";

export async function seedTenantRbacWithClient(client: PoolClient, tenantId: string): Promise<void> {
  await ensureOrgCatalog(client, tenantId);
  for (const [code, description] of Object.entries(PERMISSION_CATALOG)) {
    await client.query(
      `INSERT INTO banking.permissions (permission_code, description) VALUES ($1,$2)
       ON CONFLICT (permission_code) DO NOTHING`,
      [code, description],
    );
  }
  for (const [code, template] of Object.entries(ROLE_TEMPLATES)) {
    if (template.scope === "PLATFORM") continue;
    await client.query(
      `INSERT INTO banking.roles (tenant_id, code, name, scope, active)
       VALUES ($1,$2,$3,$4,true)
       ON CONFLICT (tenant_id, code) DO UPDATE SET name = EXCLUDED.name, scope = EXCLUDED.scope`,
      [tenantId, code, template.name, template.scope],
    );
    const role = await client.query<{ role_id: string }>(
      `SELECT role_id FROM banking.roles WHERE tenant_id = $1 AND code = $2`,
      [tenantId, code],
    );
    const roleId = role.rows[0].role_id;
    for (const permission of template.permissions) {
      await client.query(
        `INSERT INTO banking.role_permissions (tenant_id, role_id, permission_code)
         VALUES ($1,$2,$3) ON CONFLICT DO NOTHING`,
        [tenantId, roleId, permission],
      );
    }
  }
}

/** Seeds configurable RBAC templates for a newly provisioned tenant (O-014 baseline). */
export async function seedTenantRbac(tenantId: string): Promise<void> {
  await withTenant(tenantId, (client) => seedTenantRbacWithClient(client, tenantId));
}

export async function provisionTenant(input: {
  tenantCode: string;
  legalName: string;
  displayName: string;
  defaultCurrency: string;
  timezone: string;
  actorId: string | null;
}): Promise<Tenant> {
  const client = await getPool().connect();
  try {
    await client.query("BEGIN");
    const inserted = await client.query<Tenant>(
      `INSERT INTO platform.tenants (tenant_code, legal_name, display_name, status, default_currency, timezone)
       VALUES ($1,$2,$3,'PROVISIONING',$4,$5)
       RETURNING *`,
      [input.tenantCode, input.legalName, input.displayName, input.defaultCurrency, input.timezone],
    );
    const tenant = inserted.rows[0];
    if (!tenant) throw new Error("TENANT_INSERT_FAILED");

    await client.query("SELECT set_config('app.tenant_id', $1, true)", [tenant.tenant_id]);
    await seedTenantRbacWithClient(client, tenant.tenant_id);
    await client.query(
      `INSERT INTO platform.platform_audit_events
         (actor_id, actor_type, action, entity_type, entity_id, payload_json)
       VALUES ($1,'PLATFORM_USER','PLATFORM.TENANT.PROVISIONED','TENANT',$2,$3::jsonb)`,
      [input.actorId, tenant.tenant_id, JSON.stringify({ tenantCode: tenant.tenant_code })],
    );
    await client.query("COMMIT");
    return tenant;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}
