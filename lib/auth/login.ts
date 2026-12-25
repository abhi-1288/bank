import { query, queryOne, withTenant } from "@/lib/db/pool";
import { getTenantByCode } from "@/lib/tenant/resolve";
import { verifyPassword } from "@/lib/auth/password";
import { createBankingSession, createPlatformSession, fingerprintHash } from "@/lib/auth/session";
import { getEnv } from "@/lib/env";
import { writePlatformAudit, writeTenantAudit } from "@/lib/audit/audit";
import { rateLimit } from "@/lib/cache/store";
import { PORTAL_PERMISSION, hasPermission, type Portal } from "@/lib/rbac/permissions";

export class LoginError extends Error {
  constructor(
    public readonly code: string,
    public readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

export { lockoutConfig };

function lockoutConfig() {
  const { LOGIN_MAX_FAILURES, LOGIN_LOCK_MINUTES } = getEnv();
  return { maxFailures: LOGIN_MAX_FAILURES, lockMinutes: LOGIN_LOCK_MINUTES };
}

export { effectiveFailures };

function effectiveFailures(failedAttempts: number, lockedUntil: Date | null): number {
  return lockedUntil && new Date(lockedUntil).getTime() <= Date.now() ? 0 : failedAttempts;
}

export { deviceContext };

function deviceContext(input: { ip?: string; userAgent?: string }) {
  return {
    deviceLabel: input.userAgent?.slice(0, 120) ?? "Web Browser",
    ipHash: fingerprintHash(input.ip),
    userAgentHash: fingerprintHash(input.userAgent),
  };
}

function userTypeForPortal(portal: Portal): "EMPLOYEE" | "CUSTOMER" | null {
  if (portal === "BANK_ADMIN" || portal === "HEAD_OFFICE" || portal === "BRANCH") return "EMPLOYEE";
  if (portal === "CUSTOMER") return "CUSTOMER";
  return null;
}

export async function authenticate(input: {
  email: string;
  password: string;
  portal: Portal;
  tenantCode?: string;
  accountNumber?: string;
  ip?: string;
  userAgent?: string;
}): Promise<{ cookie: string; portal: Portal; displayName: string; tenantCode: string | null; platformUserId?: string }> {
  const rate = await rateLimit(`auth:login:${input.ip ?? "unknown"}:${input.email}`, 10, 300);
  if (!rate.allowed) throw new LoginError("RATE_LIMITED", 429, "Too many login attempts. Try again later.");
  const { maxFailures, lockMinutes } = lockoutConfig();
  const context = deviceContext(input);

  if (input.portal === "PLATFORM") {
    const user = await queryOne<{ platform_user_id: string; email: string; display_name: string }>(
      `SELECT platform_user_id, email, display_name FROM platform.platform_users
        WHERE email = $1 AND status = 'ACTIVE'`,
      [input.email],
    );
    const cred = user
      ? await queryOne<{ password_hash: string; failed_attempts: number; locked_until: Date | null }>(
          `SELECT password_hash, failed_attempts, locked_until FROM platform.platform_credentials WHERE platform_user_id = $1`,
          [user.platform_user_id],
        )
      : null;

    if (!user || !cred) throw new LoginError("INVALID_CREDENTIALS", 401, "Invalid credentials.");
    if (cred.locked_until && new Date(cred.locked_until).getTime() > Date.now()) {
      throw new LoginError("ACCOUNT_LOCKED", 423, "Account temporarily locked.");
    }
    if (!(await verifyPassword(cred.password_hash, input.password))) {
      const failures = effectiveFailures(cred.failed_attempts, cred.locked_until) + 1;
      const lockedUntil = failures >= maxFailures ? new Date(Date.now() + lockMinutes * 60_000) : null;
      await query(
        `UPDATE platform.platform_credentials SET failed_attempts = $2, locked_until = $3, updated_at = now()
          WHERE platform_user_id = $1`,
        [user.platform_user_id, lockedUntil ? 0 : failures, lockedUntil],
      );
      await writePlatformAudit({
        actorId: user.platform_user_id,
        actorType: "PLATFORM_USER",
        action: "AUTH.LOGIN.FAILED",
        payload: { reason: "BAD_PASSWORD", ...context },
      });
      throw new LoginError("INVALID_CREDENTIALS", 401, "Invalid credentials.");
    }

    await query(
      `UPDATE platform.platform_credentials SET failed_attempts = 0, locked_until = NULL, updated_at = now()
        WHERE platform_user_id = $1`,
      [user.platform_user_id],
    );
    const cookie = await createPlatformSession({
      platformUserId: user.platform_user_id,
      ip: input.ip,
      userAgent: input.userAgent,
      deviceLabel: context.deviceLabel,
    });
    await writePlatformAudit({
      actorId: user.platform_user_id,
      actorType: "PLATFORM_USER",
      action: "AUTH.LOGIN",
      payload: { portal: input.portal, ...context },
    });
    return { cookie, portal: "PLATFORM", displayName: user.display_name, tenantCode: null, platformUserId: user.platform_user_id };
  }

  const userType = userTypeForPortal(input.portal);
  if (!userType) throw new LoginError("INVALID_PORTAL", 400, "Unsupported portal.");
  if (!input.tenantCode) throw new LoginError("TENANT_REQUIRED", 400, "tenantCode is required for bank logins.");

  const tenant = await getTenantByCode(input.tenantCode);
  if (!tenant || tenant.status !== "ACTIVE") throw new LoginError("INVALID_CREDENTIALS", 401, "Invalid credentials.");

  const user = await withTenant(tenant.tenant_id, (client) => {
    if (input.portal === "CUSTOMER" && input.accountNumber) {
      return client
        .query<{ user_id: string; email: string; display_name: string }>(
          `SELECT u.user_id, u.email, u.display_name
             FROM banking.users u
             JOIN banking.customers c
               ON c.tenant_id = u.tenant_id AND c.user_id = u.user_id
             JOIN public.bank_accounts ba
               ON ba.tenant_id = c.tenant_id AND ba.customer_id = c.customer_id
            WHERE u.tenant_id = $1
              AND u.user_type = 'CUSTOMER'
              AND u.status = 'ACTIVE'
              AND ba.account_number = $2
            LIMIT 1`,
          [tenant.tenant_id, input.accountNumber],
        )
        .then((r) => r.rows[0] ?? null);
    }
    return client
      .query<{ user_id: string; email: string; display_name: string }>(
        `SELECT user_id, email, display_name FROM banking.users
          WHERE tenant_id = $1
            AND (email = $2 OR regexp_replace(COALESCE(mobile, ''), '\\D', '', 'g') IN ($2, '91' || $2))
            AND user_type = $3
            AND status = 'ACTIVE'`,
        [tenant.tenant_id, input.email, userType],
      )
      .then((r) => r.rows[0] ?? null);
  });
  const cred = user
    ? await withTenant(tenant.tenant_id, (client) =>
        client
          .query<{ password_hash: string; failed_attempts: number; locked_until: Date | null }>(
            `SELECT password_hash, failed_attempts, locked_until FROM banking.credentials WHERE tenant_id = $1 AND user_id = $2`,
            [tenant.tenant_id, user.user_id],
          )
          .then((r) => r.rows[0] ?? null),
      )
    : null;

  if (!user || !cred) throw new LoginError("INVALID_CREDENTIALS", 401, "Invalid credentials.");
  if (cred.locked_until && new Date(cred.locked_until).getTime() > Date.now()) {
    throw new LoginError("ACCOUNT_LOCKED", 423, "Account temporarily locked.");
  }
  if (!(await verifyPassword(cred.password_hash, input.password))) {
    const failures = effectiveFailures(cred.failed_attempts, cred.locked_until) + 1;
    const lockedUntil = failures >= maxFailures ? new Date(Date.now() + lockMinutes * 60_000) : null;
    await withTenant(tenant.tenant_id, (client) =>
      client.query(
        `UPDATE banking.credentials SET failed_attempts = $2, locked_until = $3, updated_at = now()
          WHERE tenant_id = $1 AND user_id = $4`,
        [tenant.tenant_id, lockedUntil ? 0 : failures, lockedUntil, user.user_id],
      ),
    );
    await writeTenantAudit(tenant.tenant_id, {
      actorId: user.user_id,
      actorType: userType,
      action: "AUTH.LOGIN.FAILED",
      payload: { reason: "BAD_PASSWORD", ...context },
    });
    throw new LoginError("INVALID_CREDENTIALS", 401, "Invalid credentials.");
  }

  await withTenant(tenant.tenant_id, (client) =>
    client.query(
      `UPDATE banking.credentials SET failed_attempts = 0, locked_until = NULL, updated_at = now()
        WHERE tenant_id = $1 AND user_id = $2`,
      [tenant.tenant_id, user.user_id],
    ),
  );
  const { roleCodes, permissionCodes } = await withTenant(tenant.tenant_id, async (client) => {
    const roles = await client.query<{ code: string }>(
      `SELECT r.code
         FROM banking.user_roles ur
         JOIN banking.roles r ON r.tenant_id = ur.tenant_id AND r.role_id = ur.role_id
        WHERE ur.tenant_id = $1 AND ur.user_id = $2 AND r.active = true
          AND ur.effective_from <= now() AND (ur.effective_to IS NULL OR ur.effective_to > now())`,
      [tenant.tenant_id, user.user_id],
    );
    const perms = await client.query<{ permission_code: string }>(
      `SELECT DISTINCT rp.permission_code
         FROM banking.user_roles ur
         JOIN banking.roles r ON r.tenant_id = ur.tenant_id AND r.role_id = ur.role_id
         JOIN banking.role_permissions rp ON rp.tenant_id = ur.tenant_id AND rp.role_id = ur.role_id
        WHERE ur.tenant_id = $1 AND ur.user_id = $2 AND r.active = true
          AND ur.effective_from <= now() AND (ur.effective_to IS NULL OR ur.effective_to > now())`,
      [tenant.tenant_id, user.user_id],
    );
    return { roleCodes: roles.rows.map((row) => row.code), permissionCodes: perms.rows.map((row) => row.permission_code) };
  });

  const canAccess = (portal: Portal) => hasPermission(permissionCodes, PORTAL_PERMISSION[portal]);

  // Resolve the portal the user's permissions actually allow (prevents /forbidden after login).
  let resolvedPortal: Portal = input.portal;
  if (!canAccess(input.portal)) {
    const candidates: Portal[] = ["BANK_ADMIN", "HEAD_OFFICE", "BRANCH", "CUSTOMER"];
    const allowed = candidates.filter((p) => canAccess(p));
    if (allowed.length === 1) {
      resolvedPortal = allowed[0];
    } else {
      const hint =
        allowed.length > 1
          ? `Use one of: ${allowed.map((p) => p.replace("_", " ")).join(", ")}.`
          : roleCodes.length === 0
            ? "No role is assigned to this account. Contact your bank admin."
            : "Contact your bank admin to assign the correct portal role.";
      throw new LoginError("PORTAL_NOT_ALLOWED", 403, `This account cannot access the selected portal. ${hint}`);
    }
  }

  const cookie = await createBankingSession({
    tenantId: tenant.tenant_id,
    userId: user.user_id,
    portal: resolvedPortal,
    ip: input.ip,
    userAgent: input.userAgent,
    deviceLabel: context.deviceLabel,
  });
  await writeTenantAudit(tenant.tenant_id, {
    actorId: user.user_id,
    actorType: userType,
    action: "AUTH.LOGIN",
    payload: { portal: resolvedPortal, selectedPortal: input.portal, ...context },
  });
  return { cookie, portal: resolvedPortal, displayName: user.display_name, tenantCode: tenant.tenant_code };
}
