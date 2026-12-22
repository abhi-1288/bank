import { randomBytes } from "node:crypto";
import { z } from "zod";

const schema = z.object({
  DATABASE_URL: z.string().min(1).optional(),
  AUTH_SECRET: z.string().min(32, "AUTH_SECRET must be at least 32 characters"),
  APP_ENV: z.enum(["development", "test", "staging", "production"]).default("development"),
  NEXT_PUBLIC_APP_NAME: z.string().default("BANK APP"),
  SESSION_COOKIE_NAME: z.string().default("bankapp_session"),
  REDIS_URL: z.string().min(1).optional(),
  POSTGRES_ADMIN_URL: z.string().min(1).optional(),
  ACCESS_TOKEN_TTL_MINUTES: z.coerce.number().int().positive().default(15),
  ABSOLUTE_SESSION_HOURS: z.coerce.number().int().positive().default(12),
  PASSWORD_MIN_LENGTH: z.coerce.number().int().min(8).max(128).default(10),
  LOGIN_MAX_FAILURES: z.coerce.number().int().min(3).max(20).default(5),
  LOGIN_LOCK_MINUTES: z.coerce.number().int().min(1).max(1440).default(15),
});

export type AppEnv = z.infer<typeof schema>;

let cached: AppEnv | null = null;
let ephemeralSecret: string | null = null;

function resolveAuthSecret(): string | undefined {
  if (process.env.AUTH_SECRET) return process.env.AUTH_SECRET;
  if (process.env.APP_ENV === "production") return undefined;
  if (!ephemeralSecret) {
    ephemeralSecret = randomBytes(32).toString("hex");
    console.warn("[AI Studio] AUTH_SECRET not set — using an ephemeral process-local secret.");
  }
  return ephemeralSecret;
}

/** Blank environment values must behave like unset values, otherwise defaults
 * such as SESSION_COOKIE_NAME are silently replaced with an empty string. */
function normalizeEnv(source: NodeJS.ProcessEnv): Record<string, string | undefined> {
  const result: Record<string, string | undefined> = {};
  for (const [key, value] of Object.entries(source)) {
    result[key] = value === "" ? undefined : value;
  }
  return result;
}

export function getEnv(): AppEnv {
  if (cached) return cached;
  const parsed = schema.safeParse({
    ...normalizeEnv(process.env),
    AUTH_SECRET: resolveAuthSecret(),
  });
  if (!parsed.success) {
    const details = parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ");
    throw new Error(`Invalid environment configuration: ${details}`);
  }
  cached = parsed.data;
  return cached;
}
