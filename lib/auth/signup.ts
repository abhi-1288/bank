import "server-only";
import { query, queryOne } from "@/lib/db/pool";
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

export async function signupPlatformAdmin(input: {
  email: string;
  password: string;
  displayName: string;
  ip?: string;
  userAgent?: string;
}): Promise<{ cookie: string; displayName: string }> {
  const email = input.email.trim().toLowerCase();

  // Ensure email is not already registered
  const existing = await queryOne<{ platform_user_id: string }>(
    `SELECT platform_user_id FROM platform.platform_users WHERE email = $1`,
    [email],
  );
  if (existing) {
    throw new SignupError("EMAIL_EXISTS", 409, "An account with this email already exists.");
  }

  const passwordHash = await hashPassword(input.password);

  // Create platform user
  const user = await queryOne<{ platform_user_id: string }>(
    `INSERT INTO platform.platform_users (email, display_name, status)
     VALUES ($1,$2,'ACTIVE')
     RETURNING platform_user_id`,
    [email, input.displayName],
  );

  if (!user) {
    throw new SignupError("USER_CREATION_FAILED", 500, "Failed to create platform user.");
  }

  // Create credentials
  await query(
    `INSERT INTO platform.platform_credentials (platform_user_id, password_hash)
     VALUES ($1,$2)`,
    [user.platform_user_id, passwordHash],
  );

  // Assign PlatformSuperAdmin role
  await query(
    `INSERT INTO platform.platform_user_roles (platform_user_id, role_code) VALUES ($1,'PlatformSuperAdmin')
     ON CONFLICT DO NOTHING`,
    [user.platform_user_id],
  );

  await writePlatformAudit({
    actorId: user.platform_user_id,
    actorType: "PLATFORM_USER",
    action: "AUTH.SIGNUP",
    payload: { email, portal: "PLATFORM" },
  });

  const cookie = await createPlatformSession({
    platformUserId: user.platform_user_id,
    ip: input.ip,
    userAgent: input.userAgent,
  });

  return { cookie, displayName: input.displayName };
}