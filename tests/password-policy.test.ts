import { describe, expect, it } from "vitest";
import { isStrongPassword, createPasswordSchema } from "@/lib/auth/password-policy";

describe("password policy", () => {
  it("accepts strong passwords meeting all requirements", async () => {
    const strong = "StrongPass1!";
    const result = createPasswordSchema.safeParse(strong);
    expect(result.success).toBe(true);
    expect(isStrongPassword(strong)).toBe(true);
  });

  it("rejects password too short", async () => {
    const short = "Short1!";
    const result = createPasswordSchema.safeParse(short);
    expect(result.success).toBe(false);
  });

  it("rejects password without lowercase", async () => {
    const noLower = "STrong1!";
    const result = createPasswordSchema.safeParse(noLower);
    expect(result.success).toBe(false);
  });

  it("rejects password without uppercase", async () => {
    const noUpper = "Strong1!";
    const result = createPasswordSchema.safeParse(noUpper);
    expect(result.success).toBe(false);
  });

  it("rejects password without digit", async () => {
    const noDigit = "StrongPass!";
    const result = createPasswordSchema.safeParse(noDigit);
    expect(result.success).toBe(false);
  });

  it("rejects password without symbol", async () => {
    const noSymbol = "StrongPass1";
    const result = createPasswordSchema.safeParse(noSymbol);
    expect(result.success).toBe(false);
  });
});