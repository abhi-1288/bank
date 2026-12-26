import "server-only";
import { withTenant } from "@/lib/db/pool";
import { readAuditLogPage } from "@/lib/bank-admin/audit";
import { listOrgCatalog } from "@/lib/tenant/org-catalog";

export async function getBankProductsAndNumbering(tenantId: string) {
  return withTenant(tenantId, async (client) => {
    const [products, numbering] = await Promise.all([
      client.query<{
        id: string;
        code: string;
        product_type_code: string;
        name: string;
        category: string;
        interest_rate_bps: number;
        min_balance_paise: string;
        fee_paise: string;
        version: number;
        status: string;
      }>(`SELECT * FROM public.banking_products WHERE tenant_id = $1 ORDER BY category, product_type_code, code`, [tenantId]),
      client.query<{
        version: number;
        branch_prefix_digits: number;
        product_code_digits: number;
        internal_prefix: string;
        sequence_digits: number;
        updated_by: string;
        updated_at: Date;
      }>(`SELECT * FROM public.account_number_configs WHERE tenant_id = $1`, [tenantId]),
    ]);
    return {
      products: products.rows.map((p) => ({
        id: p.id,
        code: p.code,
        productTypeCode: p.product_type_code,
        name: p.name,
        category: p.category,
        interestRateBps: p.interest_rate_bps,
        minBalancePaise: Number(p.min_balance_paise),
        feePaise: Number(p.fee_paise),
        version: p.version,
        status: p.status,
      })),
      numbering: numbering.rows[0]
        ? { ...numbering.rows[0], updatedAt: numbering.rows[0].updated_at.toISOString() }
        : null,
    };
  });
}

export async function getBankAccessControl(tenantId: string) {
  return withTenant(tenantId, async (client) => {
    const [roles, catalog] = await Promise.all([
      client.query<{ code: string; name: string; scope: string }>(
        `SELECT code, name, scope FROM banking.roles WHERE tenant_id = $1 AND active = true ORDER BY code`,
        [tenantId],
      ),
      listOrgCatalog(client, tenantId),
    ]);
    const rolePermissions = await client.query<{ role_code: string; permission_code: string }>(
      `SELECT r.code AS role_code, rp.permission_code
         FROM banking.role_permissions rp
         JOIN banking.roles r ON r.tenant_id = rp.tenant_id AND r.role_id = rp.role_id
        WHERE rp.tenant_id = $1 AND r.active = true
        ORDER BY r.code, rp.permission_code`,
      [tenantId],
    );
    const byRole = new Map<string, string[]>();
    for (const row of rolePermissions.rows) {
      byRole.set(row.role_code, [...(byRole.get(row.role_code) ?? []), row.permission_code]);
    }
    return {
      roles: roles.rows.map((r) => ({ ...r, permissions: byRole.get(r.code) ?? [] })),
      catalog,
    };
  });
}

export async function getBankAuditLog(tenantId: string) {
  return readAuditLogPage(tenantId, { limit: 15, offset: 0, range: "today" });
}
