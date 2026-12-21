import type { Session } from "@/lib/auth/session";
import { getStore } from "@/lib/bank-engine/store";
import { query, withTenant } from "@/lib/db/pool";

const LOGIN_ACTIONS = ["AUTH.LOGIN", "AUTH.LOGIN.FAILED"] as const;

export interface LoginHistoryItem {
  eventId: string;
  occurredAt: string;
  portal: string | null;
  outcome: "SUCCESS" | "FAILED";
  deviceLabel: string | null;
  ipHash: string | null;
  userAgentHash: string | null;
}

function payloadObject(value: unknown): Record<string, unknown> {
  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value);
      return parsed && typeof parsed === "object" ? (parsed as Record<string, unknown>) : {};
    } catch {
      return {};
    }
  }
  return value && typeof value === "object" ? (value as Record<string, unknown>) : {};
}

function fromAudit(row: {
  event_id: string;
  created_at: Date | string;
  action: string;
  payload_json: unknown;
}): LoginHistoryItem {
  const payload = payloadObject(row.payload_json);
  return {
    eventId: row.event_id,
    occurredAt: new Date(row.created_at).toISOString(),
    portal: typeof payload.portal === "string" ? payload.portal : null,
    outcome: row.action === "AUTH.LOGIN.FAILED" ? "FAILED" : "SUCCESS",
    deviceLabel: typeof payload.deviceLabel === "string" ? payload.deviceLabel : null,
    ipHash: typeof payload.ipHash === "string" ? payload.ipHash : null,
    userAgentHash: typeof payload.userAgentHash === "string" ? payload.userAgentHash : null,
  };
}

export async function getLoginHistory(session: Session): Promise<LoginHistoryItem[]> {
  if (session.mode === "SANDBOX") {
    const uid = session.userId ?? session.platformUserId;
    return getStore()
      .sessions.filter((s) => s.userId === uid)
      .map((s) => ({
        eventId: s.sessionId,
        occurredAt: s.lastSeenAt,
        portal: s.portal,
        outcome: s.revoked ? "FAILED" : "SUCCESS",
        deviceLabel: s.deviceLabel,
        ipHash: null,
        userAgentHash: null,
      }));
  }

  if (session.kind === "PLATFORM") {
    const result = await query<{
      event_id: string;
      created_at: Date | string;
      action: string;
      payload_json: unknown;
    }>(
      `SELECT event_id, created_at, action, payload_json
         FROM platform.platform_audit_events
        WHERE actor_id = $1 AND action = ANY($2::varchar[])
        ORDER BY created_at DESC LIMIT 50`,
      [session.platformUserId, [...LOGIN_ACTIONS]],
    );
    return result.rows.map(fromAudit);
  }

  return withTenant(session.tenantId!, async (client) => {
    const result = await client.query<{
      event_id: string;
      created_at: Date | string;
      action: string;
      payload_json: unknown;
    }>(
      `SELECT event_id, created_at, action, payload_json
         FROM banking.audit_events
        WHERE tenant_id = $1 AND actor_id = $2 AND action = ANY($3::varchar[])
        ORDER BY created_at DESC LIMIT 50`,
      [session.tenantId, session.userId, [...LOGIN_ACTIONS]],
    );
    return result.rows.map(fromAudit);
  });
}
