import { afterEach, describe, expect, it, vi } from "vitest";

describe("environment defaults", () => {
  const originalCookieName = process.env.SESSION_COOKIE_NAME;

  afterEach(() => {
    if (originalCookieName === undefined) delete process.env.SESSION_COOKIE_NAME;
    else process.env.SESSION_COOKIE_NAME = originalCookieName;
    vi.resetModules();
  });

  it("uses the default session cookie name when SESSION_COOKIE_NAME is blank", async () => {
    vi.resetModules();
    process.env.SESSION_COOKIE_NAME = "";
    const { getEnv } = await import("@/lib/env");
    expect(getEnv().SESSION_COOKIE_NAME).toBe("bankapp_session");
  });
});
