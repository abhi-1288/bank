import { describe, expect, it } from "vitest";
import { lockoutConfig, effectiveFailures, deviceContext } from "@/lib/auth/login";

describe("lockout tuning", () => {
  it("reads max failures and lock minutes from env config", () => {
    const cfg = lockoutConfig();
    expect(typeof cfg.maxFailures).toBe("number");
    expect(typeof cfg.lockMinutes).toBe("number");
  });

  it("effectiveFailures returns 0 when already locked until is in the future", () => {
    const result = effectiveFailures(3, new Date(Date.now() + 60_000));
    expect(result).toBe(0);
  });

  it("effectiveFailures returns count when not locked or lock expired", () => {
    const result = effectiveFailures(3, null);
    expect(result).toBe(4); // 3 + 1
    const result2 = effectiveFailures(2, new Date(Date.now() - 60_000));
    expect(result2).toBe(3);
  });

  it("deviceContext builds device label and hashes", () => {
    const ctx = deviceContext({ ip: "127.0.0.1", userAgent: "TestBrowser/1.0" });
    expect(ctx.deviceLabel).toBeDefined();
    expect(ctx.ipHash).toBeDefined();
    expect(ctx.userAgentHash).toBeDefined();
  });
});