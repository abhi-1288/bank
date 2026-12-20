import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

const KEY_LENGTH = 64;

/** Hash a user password or bank secret code using Node scrypt with a per-secret random salt. */
export function hashSecret(plain: string): string {
  const salt = randomBytes(16).toString("hex");
  const derived = scryptSync(plain, salt, KEY_LENGTH).toString("hex");
  return `scrypt:${salt}:${derived}`;
}

/** Constant-time verification of a plaintext password or bank secret code against a stored scrypt hash. */
export function verifySecret(plain: string, stored: string | undefined | null): boolean {
  if (!plain || !stored) return false;
  const parts = stored.split(":");
  if (parts.length !== 3 || parts[0] !== "scrypt") return false;
  const [, salt, hexHash] = parts;
  try {
    const derived = scryptSync(plain, salt, KEY_LENGTH);
    const expected = Buffer.from(hexHash, "hex");
    if (derived.length !== expected.length) return false;
    return timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

export function normalizeIdentifier(input: string): { email: string | null; mobile: string | null } {
  const trimmed = input.trim();
  if (trimmed.includes("@")) {
    return { email: trimmed.toLowerCase(), mobile: null };
  }
  const digits = trimmed.replace(/\D/g, "");
  if (digits.length >= 10 && digits.length <= 15) {
    return { email: null, mobile: digits.slice(-10) };
  }
  return { email: null, mobile: null };
}
