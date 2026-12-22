import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { lockoutConfig, effectiveFailures, deviceContext } from "@/lib/auth/login";

describe("lockout tuning", () => {
  it("reads max failures and lock minutes from env config", () => {
    const cfg = lockoutConfig();
    expect(typeof cfg.maxFailures).toBe("number");
    expect(typeof cfg.lockMinutes).toBe("number");
  });

  it("resets the counter to 0 after a lock has expired", () => {
    expect(effectiveFailures(3, new Date(Date.now() - 60_000))).toBe(0);
  });

  it("keeps the failure count while locked or when no lock exists", () => {
    expect(effectiveFailures(3, new Date(Date.now() + 60_000))).toBe(3);
    expect(effectiveFailures(3, null)).toBe(3);
  });

  it("deviceContext builds device label and hashes", () => {
    const ctx = deviceContext({ ip: "127.0.0.1", userAgent: "TestBrowser/1.0" });
    expect(ctx.deviceLabel).toBeDefined();
    expect(ctx.ipHash).toBeDefined();
    expect(ctx.userAgentHash).toBeDefined();
  });
});
