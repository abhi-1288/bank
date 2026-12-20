import { getEnv } from "@/lib/env";

/**
 * PROPOSED DESIGN. Cache/rate-limit abstraction with an in-memory default for
 * local development and an optional Redis backend (O-016 open decision).
 * All keys must be tenant/user scoped by callers.
 */

interface Store {
  get(key: string): Promise<string | null>;
  set(key: string, value: string, ttlSeconds: number): Promise<void>;
  del(key: string): Promise<void>;
  incr(key: string, ttlSeconds: number): Promise<number>;
}

const memory = new Map<string, { value: string; expiresAt: number }>();
const counters = new Map<string, { count: number; expiresAt: number }>();

function prune(): void {
  const now = Date.now();
  for (const [key, entry] of memory) if (entry.expiresAt <= now) memory.delete(key);
  for (const [key, entry] of counters) if (entry.expiresAt <= now) counters.delete(key);
}

const memoryStore: Store = {
  async get(key) {
    prune();
    return memory.get(key)?.value ?? null;
  },
  async set(key, value, ttlSeconds) {
    memory.set(key, { value, expiresAt: Date.now() + ttlSeconds * 1000 });
  },
  async del(key) {
    memory.delete(key);
  },
  async incr(key, ttlSeconds) {
    prune();
    const existing = counters.get(key);
    const count = existing ? existing.count + 1 : 1;
    counters.set(key, { count, expiresAt: Date.now() + ttlSeconds * 1000 });
    return count;
  },
};

let redisStore: Store | null | undefined;

async function getStore(): Promise<Store> {
  const { REDIS_URL } = getEnv();
  if (!REDIS_URL) return memoryStore;
  if (redisStore !== undefined) return redisStore ?? memoryStore;
  try {
    const { default: Redis } = await import("ioredis");
    const client = new Redis(REDIS_URL, { lazyConnect: true, maxRetriesPerRequest: 1 });
    await client.connect();
    redisStore = {
      async get(key) {
        return client.get(key);
      },
      async set(key, value, ttlSeconds) {
        await client.set(key, value, "EX", ttlSeconds);
      },
      async del(key) {
        await client.del(key);
      },
      async incr(key, ttlSeconds) {
        const count = await client.incr(key);
        if (count === 1) await client.expire(key, ttlSeconds);
        return count;
      },
    };
    return redisStore;
  } catch {
    redisStore = null;
    return memoryStore;
  }
}

export async function cacheGet(key: string): Promise<string | null> {
  return (await getStore()).get(key);
}

export async function cacheSet(key: string, value: string, ttlSeconds = 300): Promise<void> {
  await (await getStore()).set(key, value, ttlSeconds);
}

export async function cacheDelete(key: string): Promise<void> {
  await (await getStore()).del(key);
}

export async function rateLimit(key: string, limit: number, windowSeconds: number) {
  const count = await (await getStore()).incr(key, windowSeconds);
  return { allowed: count <= limit, remaining: Math.max(0, limit - count) };
}
