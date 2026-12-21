import "server-only";
import { createHmac, randomUUID } from "node:crypto";
import { cookies } from "next/headers";
import type { NextRequest, NextResponse } from "next/server";
import { getEnv } from "@/lib/env";
import { withTenant, query, queryOne } from "@/lib/db/pool";
import { newToken } from "@/lib/utils";
import { PORTALS, type Portal } from "@/lib/rbac/permissions";
import { getStore } from "@/lib/bank-engine/store";
import {
  decodeSessionToken,
  encodeSessionToken,
  hashSessionToken,
  safeEqualHex,
  type SessionKind,
} from "@/lib/auth/session-token";

export type { SessionKind } from "@/lib/auth/session-token";

export interface Session {
  kind: SessionKind;
  mode?: "POSTGRES" | "SANDBOX";
  sessionId: string;
  tenantId: string | null;
  tenantCode: string | null;
  tenantName: string | null;
  userId: string | null;
  platformUserId: string | null;
  branchId?: string | null;
  customerId?: string | null;
  employeeId?: string | null;
  userType: "EMPLOYEE" | "CUSTOMER" | null;
  displayName: string;
  email: string;
  portal: Portal;
  roleCodes: string[];
  expiresAt: Date;
  ip?: string;
  userAgent?: string;
  deviceLabel?: string;
}

function encode(kind: SessionKind, tenantId: string | null, token: string): string {
  return encodeSessionToken(kind, tenantId, token, getEnv().AUTH_SECRET);
}

function signSandbox(sessionId: string, userId: string, portal: Portal): string {
  return createHmac("sha256", getEnv().AUTH_SECRET)
    .update(`sbx|${sessionId}|${userId}|${portal}`)
    .digest("hex");
}

export function createSandboxSession(input: {
  userId: string;
  portal: Portal;
  bankId: string | null;
  deviceLabel?: string;
}): string {
  const store = getStore();
  const sessionId = `sbxsess-${randomUUID().slice(0, 12)}`;
  const now = new Date().toISOString();
  store.sessions.unshift({
    sessionId,
    userId: input.userId,
    portal: input.portal,
    bankId: input.bankId,
    deviceLabel: input.deviceLabel ?? "Web Browser (Sandbox)",
    issuedAt: now,
    lastSeenAt: now,
    revoked: false,
  });
  return `sbx.${sessionId}.${input.userId}.${input.portal}.${signSandbox(sessionId, input.userId, input.portal)}`;
}

function loadSandboxSession(raw: string): Session | null {
  const parts = raw.split(".");
  if (parts.length !== 5 || parts[0] !== "sbx") return null;
  const [, sessionId, userId, portal, sig] = parts;
  if (!isValidPortal(portal)) return null;
  const expected = signSandbox(sessionId, userId, portal);
  if (!safeEqualHex(sig, expected)) return null;

  const store = getStore();
  const meta = store.sessions.find((s) => s.sessionId === sessionId && s.userId === userId && !s.revoked);
  if (!meta) return null;
  const user = store.users.find((u) => u.id === userId);
  if (!user) return null;

  // Enforce 15-minute employee inactivity timeout
  const now = Date.now();
  const ttlMinutes = user.portal === "CUSTOMER" ? 60 : getEnv().ACCESS_TOKEN_TTL_MINUTES;
  const lastSeen = new Date(meta.lastSeenAt).getTime();
  if (now - lastSeen > ttlMinutes * 60_000) {
    meta.revoked = true;
    return null;
  }
  meta.lastSeenAt = new Date(now).toISOString();

  const bank = user.bankId ? store.banks.find((b) => b.id === user.bankId) : null;
  const isPlatform = user.portal === "PLATFORM";
  return {
    kind: isPlatform ? "PLATFORM" : "BANKING",
    mode: "SANDBOX",
    sessionId,
    tenantId: bank?.id ?? null,
    tenantCode: bank?.code ?? null,
    tenantName: bank?.displayName ?? (isPlatform ? "Platform Control Plane" : null),
    userId: isPlatform ? null : user.id,
    platformUserId: isPlatform ? user.id : null,
    branchId: user.branchId,
    customerId: user.customerId,
    employeeId: user.employeeId,
    userType: isPlatform ? null : user.portal === "CUSTOMER" ? "CUSTOMER" : "EMPLOYEE",
    displayName: user.displayName,
    email: user.email ?? user.mobile ?? "",
    portal: user.portal,
    roleCodes: user.roleCodes,
    expiresAt: new Date(now + ttlMinutes * 60_000),
  };
}

export function tokenHash(token: string): string {
  return hashSessionToken(token);
}

export function fingerprintHash(value: string | undefined): string | null {
  if (!value) return null;
  const { AUTH_SECRET } = getEnv();
  return createHmac("sha256", AUTH_SECRET).update(`fp|${value}`).digest("hex");
}

function cookieName(): string {
  return getEnv().SESSION_COOKIE_NAME;
}

export function applySessionCookie(response: NextResponse, raw: string): void {
  const { APP_ENV, ABSOLUTE_SESSION_HOURS } = getEnv();
  response.cookies.set(cookieName(), raw, {
    httpOnly: true,
    sameSite: "lax",
    secure: APP_ENV === "production",
    path: "/",
    maxAge: ABSOLUTE_SESSION_HOURS * 3600,
  });
}

export function clearSessionCookie(response: NextResponse): void {
  response.cookies.set(cookieName(), "", { httpOnly: true, sameSite: "lax", path: "/", maxAge: 0 });
}

export async function createBankingSession(input: {
  tenantId: string;
  userId: string;
  portal: Portal;
  ip?: string;
  userAgent?: string;
  deviceLabel?: string;
}): Promise<string> {
  const { ACCESS_TOKEN_TTL_MINUTES, ABSOLUTE_SESSION_HOURS } = getEnv();
  const token = newToken();
  const expiresAt = new Date(Date.now() + ACCESS_TOKEN_TTL_MINUTES * 60_000);
  const absoluteAt = new Date(Date.now() + ABSOLUTE_SESSION_HOURS * 3_600_000);
  await withTenant(input.tenantId, (client) =>
    client.query(
      `INSERT INTO banking.sessions
         (tenant_id, user_id, portal, token_hash, issued_at, last_seen_at, expires_at, absolute_expires_at, ip_hash, user_agent_hash, device_label)
       VALUES ($1,$2,$3,$4,now(),now(),$5,$6,$7,$8,$9)`,
      [
        input.tenantId,
        input.userId,
        input.portal,
        tokenHash(token),
        expiresAt,
        absoluteAt,
        fingerprintHash(input.ip),
        fingerprintHash(input.userAgent),
        input.deviceLabel?.slice(0, 120) ?? null,
      ],
    ),
  );
  return encode("BANKING", input.tenantId, token);
}

export async function createPlatformSession(input: {
  platformUserId: string;
  ip?: string;
  userAgent?: string;
  deviceLabel?: string;
}): Promise<string> {
  const { ACCESS_TOKEN_TTL_MINUTES, ABSOLUTE_SESSION_HOURS } = getEnv();
  const token = newToken();
  const expiresAt = new Date(Date.now() + ACCESS_TOKEN_TTL_MINUTES * 60_000);
  const absoluteAt = new Date(Date.now() + ABSOLUTE_SESSION_HOURS * 3_600_000);
  await query(
    `INSERT INTO platform.platform_sessions
       (platform_user_id, token_hash, issued_at, last_seen_at, expires_at, absolute_expires_at, ip_hash, user_agent_hash, device_label)
     VALUES ($1,$2,now(),now(),$3,$4,$5,$6,$7)`,
    [
      input.platformUserId,
      tokenHash(token),
      expiresAt,
      absoluteAt,
      fingerprintHash(input.ip),
      fingerprintHash(input.userAgent),
      input.deviceLabel?.slice(0, 120) ?? null,
    ],
  );
  return encode("PLATFORM", null, token);
}

async function loadBankingSession(tenantId: string, hash: string): Promise<Session | null> {
  const { ACCESS_TOKEN_TTL_MINUTES } = getEnv();
  return withTenant(tenantId, async (client) => {
    const result = await client.query(
      `SELECT s.session_id, s.user_id, s.portal, s.expires_at, s.absolute_expires_at,
              u.email, u.display_name, u.user_type, t.tenant_code, t.display_name AS tenant_name
         FROM banking.sessions s
         JOIN banking.users u ON u.tenant_id = s.tenant_id AND u.user_id = s.user_id
         JOIN platform.tenants t ON t.tenant_id = s.tenant_id
        WHERE s.token_hash = $1 AND s.revoked_at IS NULL AND u.status = 'ACTIVE' AND t.status = 'ACTIVE'
        LIMIT 1`,
      [hash],
    );
    const row = result.rows[0];
    if (!row) return null;
    const now = Date.now();
    if (new Date(row.expires_at).getTime() <= now || new Date(row.absolute_expires_at).getTime() <= now) return null;

    const roles = await client.query(
      `SELECT r.code
         FROM banking.user_roles ur
         JOIN banking.roles r ON r.tenant_id = ur.tenant_id AND r.role_id = ur.role_id
        WHERE ur.tenant_id = $1 AND ur.user_id = $2 AND r.active = true
          AND ur.effective_from <= now() AND (ur.effective_to IS NULL OR ur.effective_to > now())`,
      [tenantId, row.user_id],
    );

    const nextExpiry = new Date(Math.min(now + ACCESS_TOKEN_TTL_MINUTES * 60_000, new Date(row.absolute_expires_at).getTime()));
    await client.query("UPDATE banking.sessions SET last_seen_at = now(), expires_at = $2 WHERE session_id = $1", [row.session_id, nextExpiry]);

    return {
      kind: "BANKING" as const,
      mode: "POSTGRES",
      sessionId: row.session_id,
      tenantId,
      tenantCode: row.tenant_code,
      tenantName: row.tenant_name,
      userId: row.user_id,
      platformUserId: null,
      userType: row.user_type,
      displayName: row.display_name,
      email: row.email,
      portal: row.portal as Portal,
      roleCodes: roles.rows.map((r: { code: string }) => r.code),
      expiresAt: nextExpiry,
    };
  });
}

async function loadPlatformSession(hash: string): Promise<Session | null> {
  const { ACCESS_TOKEN_TTL_MINUTES } = getEnv();
  const row = await queryOne(
    `SELECT s.session_id, s.platform_user_id, s.expires_at, s.absolute_expires_at,
            u.email, u.display_name
       FROM platform.platform_sessions s
       JOIN platform.platform_users u ON u.platform_user_id = s.platform_user_id
      WHERE s.token_hash = $1 AND s.revoked_at IS NULL AND u.status = 'ACTIVE'
      LIMIT 1`,
    [hash],
  );
  if (!row) return null;
  const now = Date.now();
  if (new Date(row.expires_at).getTime() <= now || new Date(row.absolute_expires_at).getTime() <= now) return null;

  const roles = await query<{ code: string }>(
    `SELECT ur.role_code AS code
       FROM platform.platform_user_roles ur
       JOIN platform.platform_roles pr ON pr.role_code = ur.role_code AND pr.active = true
      WHERE ur.platform_user_id = $1`,
    [row.platform_user_id],
  );

  const nextExpiry = new Date(Math.min(now + ACCESS_TOKEN_TTL_MINUTES * 60_000, new Date(row.absolute_expires_at).getTime()));
  await query("UPDATE platform.platform_sessions SET last_seen_at = now(), expires_at = $2 WHERE session_id = $1", [row.session_id, nextExpiry]);

  return {
    kind: "PLATFORM",
    mode: "POSTGRES",
    sessionId: row.session_id,
    tenantId: null,
    tenantCode: null,
    tenantName: null,
    userId: null,
    platformUserId: row.platform_user_id,
    userType: null,
    displayName: row.display_name,
    email: row.email,
    portal: "PLATFORM",
    roleCodes: roles.rows.map((r: { code: string }) => r.code),
    expiresAt: nextExpiry,
  };
}

export async function loadSession(raw: string | undefined): Promise<Session | null> {
  if (!raw) return null;
  if (raw.startsWith("sbx.")) return loadSandboxSession(raw);
  const parsed = decodeSessionToken(raw, getEnv().AUTH_SECRET);
  if (!parsed) return null;
  const hash = tokenHash(parsed.token);
  if (parsed.kind === "BANKING" && parsed.tenantId) return loadBankingSession(parsed.tenantId, hash);
  if (parsed.kind === "PLATFORM") return loadPlatformSession(hash);
  return null;
}

export async function getCurrentSession(): Promise<Session | null> {
  const store = await cookies();
  return loadSession(store.get(cookieName())?.value);
}

export async function getRequestSession(request: NextRequest): Promise<Session | null> {
  return loadSession(request.cookies.get(cookieName())?.value);
}

export async function listSessions(session: Session) {
  if (session.mode === "SANDBOX") {
    const uid = session.userId ?? session.platformUserId;
    return getStore()
      .sessions.filter((s) => s.userId === uid)
      .map((s) => ({
        session_id: s.sessionId,
        portal: s.portal,
        device_label: s.deviceLabel,
        issued_at: s.issuedAt,
        last_seen_at: s.lastSeenAt,
        revoked_at: s.revoked ? s.lastSeenAt : null,
      }));
  }
  if (session.kind === "PLATFORM") {
    const result = await query(
      `SELECT session_id, issued_at, last_seen_at, expires_at, absolute_expires_at, revoked_at, device_label
         FROM platform.platform_sessions WHERE platform_user_id = $1 ORDER BY issued_at DESC LIMIT 25`,
      [session.platformUserId],
    );
    return result.rows;
  }
  return withTenant(session.tenantId!, (client) =>
    client
      .query(
        `SELECT session_id, portal, issued_at, last_seen_at, expires_at, absolute_expires_at, revoked_at, device_label
           FROM banking.sessions WHERE tenant_id = $1 AND user_id = $2 ORDER BY issued_at DESC LIMIT 25`,
        [session.tenantId, session.userId],
      )
      .then((r) => r.rows),
  );
}

export async function revokeSession(session: Session, sessionId: string): Promise<boolean> {
  if (session.mode === "SANDBOX") {
    const uid = session.userId ?? session.platformUserId;
    const target = getStore().sessions.find((s) => s.sessionId === sessionId && s.userId === uid && !s.revoked);
    if (!target) return false;
    target.revoked = true;
    return true;
  }
  if (session.kind === "PLATFORM") {
    const result = await query(
      `UPDATE platform.platform_sessions SET revoked_at = now()
        WHERE session_id = $1 AND platform_user_id = $2 AND revoked_at IS NULL`,
      [sessionId, session.platformUserId],
    );
    return (result.rowCount ?? 0) > 0;
  }
  return withTenant(session.tenantId!, async (client) => {
    const result = await client.query(
      `UPDATE banking.sessions SET revoked_at = now()
        WHERE session_id = $1 AND tenant_id = $2 AND user_id = $3 AND revoked_at IS NULL`,
      [sessionId, session.tenantId, session.userId],
    );
    return (result.rowCount ?? 0) > 0;
  });
}

export async function revokeOtherSessions(session: Session): Promise<number> {
  if (session.mode === "SANDBOX") {
    const uid = session.userId ?? session.platformUserId;
    let count = 0;
    for (const item of getStore().sessions) {
      if (item.userId === uid && item.sessionId !== session.sessionId && !item.revoked) {
        item.revoked = true;
        count += 1;
      }
    }
    return count;
  }
  if (session.kind === "PLATFORM") {
    const result = await query(
      `UPDATE platform.platform_sessions SET revoked_at = now()
        WHERE platform_user_id = $1 AND session_id <> $2 AND revoked_at IS NULL`,
      [session.platformUserId, session.sessionId],
    );
    return result.rowCount ?? 0;
  }
  return withTenant(session.tenantId!, async (client) => {
    const result = await client.query(
      `UPDATE banking.sessions SET revoked_at = now()
        WHERE tenant_id = $1 AND user_id = $2 AND session_id <> $3 AND revoked_at IS NULL`,
      [session.tenantId, session.userId, session.sessionId],
    );
    return result.rowCount ?? 0;
  });
}

export async function revokeCurrentSession(session: Session): Promise<void> {
  await revokeSession(session, session.sessionId);
}

export function isValidPortal(value: string): value is Portal {
  return (PORTALS as readonly string[]).includes(value);
}
