import { describe, expect, it } from "vitest";
import { hashPassword, verifyPassword } from "@/lib/auth/password";

describe("credential hashing", () => {
  it("uses Argon2id hashes that verify correctly", async () => {
    const hash = await hashPassword("Synthetic!Passphrase-2026");
    expect(hash).toMatch(/^\$argon2id\$/);
    expect(await verifyPassword(hash, "Synthetic!Passphrase-2026")).toBe(true);
  });

  it("rejects a wrong password", async () => {
    const hash = await hashPassword("Synthetic!Passphrase-2026");
    expect(await verifyPassword(hash, "WrongPassword-2026")).toBe(false);
  });

  it("returns false for malformed stored hashes instead of throwing", async () => {
    expect(await verifyPassword("not-a-real-hash", "anything-at-all")).toBe(false);
  });
});
