import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/env", () => ({
  getEnv: () => ({ DATABASE_URL: undefined, APP_ENV: "test" }),
}));

import { DatabaseConfigurationError, getPool, isDbUnavailableError } from "@/lib/db/pool";

describe("PostgreSQL configuration", () => {
  it("fails closed when DATABASE_URL is missing instead of returning a mock pool", () => {
    const runtime = globalThis as typeof globalThis & { __bankappPool?: unknown };
    const previousPool = runtime.__bankappPool;
    delete runtime.__bankappPool;
    try {
      expect(() => getPool()).toThrowError(DatabaseConfigurationError);
    } finally {
      if (previousPool) runtime.__bankappPool = previousPool;
    }
  });

  it("classifies missing database configuration as unavailable", () => {
    expect(isDbUnavailableError(new DatabaseConfigurationError())).toBe(true);
  });
});
