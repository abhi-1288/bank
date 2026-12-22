import { beforeEach, describe, expect, it, vi } from "vitest";

const { queryMock, withTenantMock } = vi.hoisted(() => ({
  queryMock: vi.fn(),
  withTenantMock: vi.fn(),
}));

vi.mock("@/lib/db/pool", () => ({
  query: queryMock,
  withTenant: withTenantMock,
}));

import { getLoginHistory } from "@/lib/auth/login-history";

describe("login history / device tracking", () => {
  beforeEach(() => {
    queryMock.mockReset();
    withTenantMock.mockReset();
  });

  it("reads structured platform login history from PostgreSQL audit rows", async () => {
    queryMock.mockResolvedValue({
      rows: [
        {
          event_id: "evt-001",
          created_at: new Date("2026-01-02T03:04:05.000Z"),
          action: "AUTH.LOGIN",
          payload_json: { portal: "PLATFORM", deviceLabel: "Web Browser", ipHash: "abc123" },
        },
      ],
    });

    const history = await getLoginHistory({
      kind: "PLATFORM",
      mode: "POSTGRES",
      sessionId: "session-001",
      tenantId: null,
      tenantCode: null,
      tenantName: "Platform",
      userId: null,
      platformUserId: "platform-user-001",
      userType: null,
      displayName: "Platform User",
      email: "operator@example.invalid",
      portal: "PLATFORM",
      roleCodes: ["PlatformSuperAdmin"],
      expiresAt: new Date("2027-12-31T00:00:00.000Z"),
    });

    expect(history).toEqual([
      {
        eventId: "evt-001",
        occurredAt: "2026-01-02T03:04:05.000Z",
        portal: "PLATFORM",
        outcome: "SUCCESS",
        deviceLabel: "Web Browser",
        ipHash: "abc123",
        userAgentHash: null,
      },
    ]);
    expect(queryMock).toHaveBeenCalledOnce();
    expect(withTenantMock).not.toHaveBeenCalled();
  });

  it("parses JSON-string audit payloads and marks failed logins", async () => {
    queryMock.mockResolvedValue({
      rows: [
        {
          event_id: "evt-002",
          created_at: "2026-01-03T03:04:05.000Z",
          action: "AUTH.LOGIN.FAILED",
          payload_json: JSON.stringify({ portal: "PLATFORM", userAgentHash: "ua123" }),
        },
      ],
    });

    const history = await getLoginHistory({
      kind: "PLATFORM",
      platformUserId: "platform-user-001",
    } as never);

    expect(history[0]).toMatchObject({
      eventId: "evt-002",
      outcome: "FAILED",
      portal: "PLATFORM",
      userAgentHash: "ua123",
    });
  });
});
