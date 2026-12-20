import "server-only";
import { queryOne } from "@/lib/db/pool";

export interface Tenant {
  tenant_id: string;
  tenant_code: string;
  legal_name: string;
  display_name: string;
  status: string;
  default_currency: string;
  timezone: string;
  branding_json: Record<string, unknown>;
}

export async function getTenantByCode(code: string): Promise<Tenant | null> {
  return queryOne<Tenant>("SELECT * FROM platform.tenants WHERE tenant_code = $1", [code.toUpperCase()]);
}

export async function getTenantById(id: string): Promise<Tenant | null> {
  return queryOne<Tenant>("SELECT * FROM platform.tenants WHERE tenant_id = $1", [id]);
}

export async function resolveTenantFromHost(hostname: string): Promise<Tenant | null> {
  return queryOne<Tenant>(
    `SELECT t.* FROM platform.tenants t
       JOIN platform.tenant_domains d ON d.tenant_id = t.tenant_id
      WHERE d.hostname = $1 AND d.is_primary = true LIMIT 1`,
    [hostname.toLowerCase()],
  );
}

export function assertTenantActive(tenant: Tenant | null): asserts tenant is Tenant {
  if (!tenant) throw new Error("TENANT_NOT_FOUND");
  if (tenant.status !== "ACTIVE") throw new Error("TENANT_NOT_ACTIVE");
}
