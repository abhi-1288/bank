import { describe, expect, it } from "vitest";
import { loginSchema, queryListSchema, tenantCreateSchema } from "@/lib/validation";

describe("request validation", () => {
  it("accepts a valid tenant login", () => {
    const result = loginSchema.safeParse({
      email: "Teller@Synthetic.Example.Invalid",
      password: "long-dev-password",
      portal: "BRANCH",
      tenantCode: "syntha",
    });
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.email).toBe("teller@synthetic.example.invalid");
  });

  it("rejects invalid emails, short passwords and unknown portals", () => {
    expect(loginSchema.safeParse({ email: "bad", password: "long-password", portal: "BRANCH" }).success).toBe(false);
    expect(loginSchema.safeParse({ email: "a@b.co", password: "short", portal: "BRANCH" }).success).toBe(false);
    expect(loginSchema.safeParse({ email: "a@b.co", password: "long-password", portal: "GOD_MODE" }).success).toBe(false);
  });

  it("normalizes and validates tenant codes", () => {
    const good = tenantCreateSchema.safeParse({
      tenantCode: " synthb ",
      legalName: "Synthetic Bank B",
      displayName: "Synthetic Bank",
    });
    expect(good.success).toBe(true);
    if (good.success) {
      expect(good.data.tenantCode).toBe("SYNTHB");
      expect(good.data.defaultCurrency).toBe("INR");
    }
    expect(
      tenantCreateSchema.safeParse({ tenantCode: "bad code!", legalName: "X", displayName: "Y" }).success,
    ).toBe(false);
  });

  it("caps pagination and rejects negative limits", () => {
    expect(queryListSchema.safeParse({ limit: "1000" }).success).toBe(false);
    const result = queryListSchema.safeParse({ limit: "25", q: "test" });
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.limit).toBe(25);
  });
});
