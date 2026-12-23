import "server-only";
import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { getCurrentSession, getRequestSession, type Session } from "@/lib/auth/session";
import { hasPermission, type Portal } from "@/lib/rbac/permissions";
import { withTenant } from "@/lib/db/pool";
import { forbidden, unauthorized, type Problem } from "@/lib/http/problem";

/** Permissions are read from the database in Postgres mode, or role templates in Sandbox mode. */
export async function loadPermissions(session: Session): Promise<string[]> {
  if (session.kind === "PLATFORM") {
    if (!session.roleCodes.length) return [];
    return queryPlatformPermissions(session.platformUserId!);
  }
  if (!session.tenantId || !session.roleCodes.length) return [];
  return withTenant(session.tenantId, async (client) => {
    const result = await client.query<{ permission_code: string }>(
      `SELECT DISTINCT rp.permission_code
         FROM banking.role_permissions rp
         JOIN banking.roles r ON r.tenant_id = rp.tenant_id AND r.role_id = rp.role_id
        WHERE rp.tenant_id = $1 AND r.active = true AND r.code = ANY($2::varchar[])`,
      [session.tenantId, session.roleCodes],
    );
    return result.rows.map((row) => row.permission_code);
  });
}

async function queryPlatformPermissions(platformUserId: string): Promise<string[]> {
  const { query } = await import("@/lib/db/pool");
  const result = await query<{ permission_code: string }>(
    `SELECT DISTINCT prp.permission_code
       FROM platform.platform_user_roles ur
       JOIN platform.platform_roles pr ON pr.role_code = ur.role_code AND pr.active = true
       JOIN platform.platform_role_permissions prp ON prp.role_code = pr.role_code
      WHERE ur.platform_user_id = $1`,
    [platformUserId],
  );
  return result.rows.map((row) => row.permission_code);
}

export async function requirePageSession(portal?: Portal): Promise<Session> {
  const session = await getCurrentSession();
  if (!session) redirect("/login");
  if (portal && session.portal !== portal) redirect("/forbidden");
  return session;
}

export async function requirePagePermission(permission: string): Promise<{ session: Session; permissions: string[] }> {
  const session = await requirePageSession();
  const permissions = await loadPermissions(session);
  if (!hasPermission(permissions, permission)) redirect("/forbidden");
  return { session, permissions };
}

export type ApiAuthorization =
  | { session: Session; permissions: string[]; error?: undefined }
  | { session?: undefined; permissions?: undefined; error: ReturnType<typeof unauthorized> | ReturnType<typeof forbidden> };

export async function authorizeApi(
  request: NextRequest,
  permission?: string | readonly string[],
): Promise<ApiAuthorization> {
  const session = await getRequestSession(request);
  if (!session) return { error: unauthorized() };
  const permissions = await loadPermissions(session);
  if (permission) {
    const allowed = Array.isArray(permission)
      ? permission.some((code) => hasPermission(permissions, code))
      : hasPermission(permissions, permission as string);
    if (!allowed) return { error: forbidden() };
  }
  return { session, permissions };
}

export type { Problem };
