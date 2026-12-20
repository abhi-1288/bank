import { describe, expect, it } from "vitest";
import {
  decodeSessionToken,
  encodeSessionToken,
  hashSessionToken,
  safeEqualHex,
} from "@/lib/auth/session-token";

const SECRET = "a-very-long-test-secret-with-at-least-32-chars";
const TOKEN = "x9K2mQ8pL7wZ1vT4nR6sY3cB5dF0hJ";

describe("session cookie tokens", () => {
  it("encodes and decodes a signed banking session", () => {
    const raw = encodeSessionToken("BANKING", "11111111-1111-4111-8111-111111111111", TOKEN, SECRET);
    const decoded = decodeSessionToken(raw, SECRET);
    expect(decoded).toEqual({
      kind: "BANKING",
      tenantId: "11111111-1111-4111-8111-111111111111",
      token: TOKEN,
    });
  });

  it("uses a dash placeholder for platform sessions", () => {
    const raw = encodeSessionToken("PLATFORM", null, TOKEN, SECRET);
    expect(decodeSessionToken(raw, SECRET)?.tenantId).toBeNull();
  });

  it("rejects tampering and malformed tokens", () => {
    const raw = encodeSessionToken("BANKING", "tenant-1", TOKEN, SECRET);
    expect(decodeSessionToken(`${raw}x`, SECRET)).toBeNull();
    expect(decodeSessionToken(raw.replace(TOKEN, "different-token-value-12345"), SECRET)).toBeNull();
    expect(decodeSessionToken("garbage", SECRET)).toBeNull();
    expect(decodeSessionToken(undefined, SECRET)).toBeNull();
  });

  it("rejects a signature from a different secret", () => {
    const raw = encodeSessionToken("PLATFORM", null, TOKEN, SECRET);
    expect(decodeSessionToken(raw, "another-secret-with-at-least-32-characters")).toBeNull();
  });

  it("hashes tokens before database storage", () => {
    expect(hashSessionToken(TOKEN)).toMatch(/^[0-9a-f]{64}$/);
    expect(hashSessionToken(TOKEN)).not.toContain(TOKEN);
    expect(safeEqualHex("abc123", "abc123")).toBe(true);
    expect(safeEqualHex("abc123", "abc124")).toBe(false);
  });
});
