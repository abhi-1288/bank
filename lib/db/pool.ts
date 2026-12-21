import "server-only";
import { Pool, type PoolClient, type QueryResult, type QueryResultRow } from "pg";
import { getEnv } from "@/lib/env";

declare global {
  var __bankappPool: Pool | undefined;
  var __bankappMockWarned: boolean | undefined;
}

function createMockPool(): Pool {
  if (!global.__bankappMockWarned) {
    global.__bankappMockWarned = true;
    console.warn("[AI Studio] DB not connected — mock active (DATABASE_URL not configured).");
  }
  const emptyResult = <T extends QueryResultRow>() =>
    ({ rows: [], rowCount: 0, command: "", oid: 0, fields: [] }) as QueryResult<T>;
  const mockClient = {
    query: async <T extends QueryResultRow>() => emptyResult<T>(),
    release: () => {},
  } as unknown as PoolClient;

  return {
    __bankappMock: true,
    query: async <T extends QueryResultRow>() => emptyResult<T>(),
    connect: async () => mockClient,
    end: async () => {},
  } as unknown as Pool;
}

/** True when no real PostgreSQL pool could be created. Health checks must not report OK in this mode. */
export function isMockPool(pool: Pool = getPool()): boolean {
  return (pool as Pool & { __bankappMock?: boolean }).__bankappMock === true;
}

export function getPool(): Pool {
  if (global.__bankappPool) return global.__bankappPool;
  const { DATABASE_URL, APP_ENV } = getEnv();
  if (!DATABASE_URL) {
    const mock = createMockPool();
    global.__bankappPool = mock;
    return mock;
  }
  try {
    const pool = new Pool({
      connectionString: DATABASE_URL,
      max: APP_ENV === "development" ? 5 : 20,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 10_000,
      ssl: APP_ENV === "production" ? { rejectUnauthorized: true } : undefined,
    });
    if (process.env.NODE_ENV !== "production") global.__bankappPool = pool;
    return pool;
  } catch {
    console.warn("[AI Studio] DB not connected — mock active.");
    return createMockPool();
  }
}

const DB_UNAVAILABLE_CODES = new Set([
  "ECONNREFUSED",
  "ENOTFOUND",
  "ETIMEDOUT",
  "EHOSTUNREACH",
  "ECONNRESET",
  "57P01",
  "57P03",
]);

export function isDbUnavailableError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const err = error as { code?: unknown; errors?: unknown; message?: unknown };
  if (typeof err.code === "string" && DB_UNAVAILABLE_CODES.has(err.code)) return true;
  if (Array.isArray(err.errors) && err.errors.some((inner) => isDbUnavailableError(inner))) return true;
  if (typeof err.message === "string" && /Connection terminated|timeout expired/i.test(err.message)) return true;
  return false;
}

export async function query<T extends QueryResultRow>(text: string, params: unknown[] = []) {
  return getPool().query<T>(text, params as never[]);
}

export async function queryOne<T extends QueryResultRow>(text: string, params: unknown[] = []): Promise<T | null> {
  const result = await query<T>(text, params);
  return result.rows[0] ?? null;
}

/**
 * Runs fn inside a transaction with app.tenant_id set for PostgreSQL RLS.
 * Tenant id must come from an authenticated session, never from request input.
 */
export async function withTenant<T>(tenantId: string, fn: (client: PoolClient) => Promise<T>): Promise<T> {
  const client = await getPool().connect();
  try {
    await client.query("BEGIN");
    await client.query("SELECT set_config('app.tenant_id', $1, true)", [tenantId]);
    const result = await fn(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}
