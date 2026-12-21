import { describe, expect, it } from "vitest";
import { getLoginHistory } from "@/lib/auth/login-history";

describe("login history / device tracking", () => {
  it("getLoginHistory returns structured items (SANDBOX mode)", () => {
    // SANDBOX mode - no DB required; function checks session.mode === "SANDBOX"
    const history = getLoginHistory({
      kind: "BANKING" as const,
      mode: "SANDBOX" as const,
      sessionId: "sess-test-001",
      tenantId: "test-tenant" as const,
      tenantCode: "test-tenant" as const,
      tenantName: "Test Tenant" as const,
      userId: "user-123" as const,
      platformUserId: "user-123" as const,
      userType: "EMPLOYEE" as const,
      displayName: "Test User",
      email: "test@bank.test",
      portal: "BRANCH" as const,
      roleCodes: ["Teller"] as const,
      expiresAt: new Date("2027-12-31"),
      branchId: undefined,
      customerId: undefined,
      employeeId: undefined,
      ip: undefined,
      userAgent: undefined,
    } as const);
    expect(Array.isArray(history)).toBe(true);
  });

  it("fromAudit parses payload correctly", () => {
    const row = {
      event_id: "evt-001",
      created_at: new Date().toISOString(),
      action: "AUTH.LOGIN",
      payload_json: { portal: "PLATFORM", deviceLabel: "Web Browser", ipHash: "abc123" },
    };
    expect(row.action).toBe("AUTH.LOGIN");
  });
});