import { describe, expect, it } from "vitest";
import { cn, formatMoney, isDecimalString, maskEmail, maskIdentifier, maskPhone } from "@/lib/utils";

describe("shared utilities", () => {
  it("masks sensitive identifiers by default", () => {
    expect(maskEmail("teller@synthetic.example.invalid")).toMatch(/^te\*+@synthetic\.example\.invalid$/);
    expect(maskPhone("9876543210")).toBe("98******10");
    expect(maskIdentifier("CUST000001")).toBe("CU••••••01");
  });

  it("validates money as decimal strings, never floats", () => {
    expect(isDecimalString("1000.00")).toBe(true);
    expect(isDecimalString("0.0001")).toBe(true);
    expect(isDecimalString("1000.00000")).toBe(false);
    expect(isDecimalString("1e5")).toBe(false);
    expect(isDecimalString("-10")).toBe(false);
  });

  it("formats INR with Indian grouping", () => {
    expect(formatMoney("1234567.50")).toContain("12,34,567.50");
  });

  it("merges conditional class names", () => {
    expect(cn("px-2", false && "hidden", "px-4")).toBe("px-4");
  });
});
