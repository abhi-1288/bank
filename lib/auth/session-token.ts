import { createHash, createHmac, timingSafeEqual } from "node:crypto";

export type SessionKind = "PLATFORM" | "BANKING";

export function signSessionToken(kind: SessionKind, tenant: string, token: string, secret: string): string {
  return createHmac("sha256", secret).update(`v1|${kind}|${tenant}|${token}`).digest("hex");
}

export function encodeSessionToken(kind: SessionKind, tenantId: string | null, token: string, secret: string): string {
  const tenant = tenantId ?? "-";
  return `v1.${kind}.${tenant}.${token}.${signSessionToken(kind, tenant, token, secret)}`;
}

export function safeEqualHex(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

export function decodeSessionToken(
  raw: string | undefined,
  secret: string,
): { kind: SessionKind; tenantId: string | null; token: string } | null {
  if (!raw) return null;
  const parts = raw.split(".");
  if (parts.length !== 5 || parts[0] !== "v1") return null;
  const [, kind, tenant, token, signature] = parts;
  if (kind !== "PLATFORM" && kind !== "BANKING") return null;
  if (!token || token.length < 20) return null;
  if (!safeEqualHex(signature, signSessionToken(kind, tenant, token, secret))) return null;
  return { kind, tenantId: tenant === "-" ? null : tenant, token };
}

export function hashSessionToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}
