import "server-only";
import { withTransaction } from "@/lib/db/pool";
import { hashPassword } from "@/lib/auth/password";
import { createPlatformSession } from "@/lib/auth/session";
import { writePlatformAudit } from "@/lib/audit/audit";

export class SignupError extends Error {
  constructor(
    public readonly code: string,
    public readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

/** Creates the first Platform Admin account atomically in PostgreSQL.
 * Bank and employee records are provisioned later through the setup wizard. */
export async function signupPlatformAdmin(input: {
  email: string;
  password: string;
  displayName: string;
  ip?: string;
  userAgent?: string;
}): Promise<{ cookie: string; displayName: string }> {
  const email = input.email.trim().toLowerCase();
  const passwordHash = await hashPassword(input.password);

  return withTransaction(async (client) => {
    // Ensure email is not already registered (locked against concurrent signups)
    const existing = await client.query<{ platform_user_id: string }>(
      `SELECT platform_user_id FROM platform.platform_users WHERE email = $1 FOR UPDATE`,
      [email],
    );
    if (existing.rowCount) {
      throw new SignupError("EMAIL_EXISTS", 409, "An account with this email already exists.");
    }

    // Create platform user
    const user = await client.query<{ platform_user_id: string }>(
      `INSERT INTO platform.platform_users (email, display_name, status)
       VALUES ($1,$2,'ACTIVE')
       RETURNING platform_user_id`,
      [email, input.displayName],
    );
    const platformUserId = user.rows[0]?.platform_user_id;
    if (!platformUserId) {
      throw new SignupError("USER_CREATION_FAILED", 500, "Failed to create platform user.");
    }

    // Create credentials
    await client.query(
      `INSERT INTO platform.platform_credentials (platform_user_id, password_hash)
       VALUES ($1,$2)`,
      [platformUserId, passwordHash],
    );

    // Ensure the bootstrap platform role and permissions exist (also self-heals after a data reset)
    await client.query(
      `INSERT INTO platform.platform_roles (role_code, name, active)
       VALUES ('PlatformSuperAdmin', 'Platform Super Admin', true)
       ON CONFLICT (role_code) DO UPDATE SET active = true`,
    );
    await client.query(
      `INSERT INTO platform.platform_role_permissions (role_code, permission_code)
       VALUES
         ('PlatformSuperAdmin', 'portal.platform.access'),
         ('PlatformSuperAdmin', 'platform.tenant.provision'),
         ('PlatformSuperAdmin', 'platform.tenant.read'),
         ('PlatformSuperAdmin', 'platform.tenant.update'),
         ('PlatformSuperAdmin', 'platform.user.manage'),
         ('PlatformSuperAdmin', 'platform.health.read'),
         ('PlatformSuperAdmin', 'audit.read')
       ON CONFLICT DO NOTHING`,
    );

    // Assign PlatformSuperAdmin role
    await client.query(
      `INSERT INTO platform.platform_user_roles (platform_user_id, role_code) VALUES ($1,'PlatformSuperAdmin')
       ON CONFLICT DO NOTHING`,
      [platformUserId],
    );

    await writePlatformAudit(
      {
        actorId: platformUserId,
        actorType: "PLATFORM_USER",
        action: "AUTH.SIGNUP",
        payload: { email, portal: "PLATFORM" },
      },
      client,
    );

    const cookie = await createPlatformSession(
      {
        platformUserId,
        ip: input.ip,
        userAgent: input.userAgent,
      },
      client,
    );

    return { cookie, displayName: input.displayName };
  });
}
