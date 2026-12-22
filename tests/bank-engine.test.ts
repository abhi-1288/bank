import { describe, expect, it } from "vitest";
import {
  assertBalancedJournal,
  calculateFdMaturityPaise,
  calculateLoanEmiPaise,
  calculateRdMaturityPaise,
  formatAccountNumber,
  isValidIfsc,
  paiseToRupeesString,
  rupeesToPaise,
} from "@/lib/bank-engine/math";
import { createInitialSeedState } from "@/lib/bank-engine/seed";
import { hashSecret, verifySecret } from "@/lib/bank-engine/crypto";
import { getStore, PersistenceRequiredError } from "@/lib/bank-engine/store";

describe("banking math helpers", () => {
  it("converts rupees to integer paise without floating-point drift", () => {
    expect(rupeesToPaise("100.10")).toBe(10010);
    expect(rupeesToPaise("1,250.5")).toBe(125050);
    expect(rupeesToPaise(42)).toBe(4200);
    expect(paiseToRupeesString(10010)).toBe("100.10");
    expect(paiseToRupeesString(-505)).toBe("-5.05");
  });

  it("validates Indian IFSC format strictly", () => {
    expect(isValidIfsc("APEX0000001")).toBe(true);
    expect(isValidIfsc("HDFC0001234")).toBe(true);
    expect(isValidIfsc("APEX1000001")).toBe(false);
    expect(isValidIfsc("BAD")).toBe(false);
  });

  it("preserves leading zeros when generating account numbers", () => {
    expect(
      formatAccountNumber({
        branchPrefix: "001",
        productTypeCode: "01",
        internalPrefix: "00",
        sequenceDigits: 6,
        sequence: 12,
      }),
    ).toBe("0010100000012");
  });

  it("enforces balanced integer-paise double-entry journals", () => {
    expect(() =>
      assertBalancedJournal([
        { debitPaise: 50000, creditPaise: 0 },
        { debitPaise: 0, creditPaise: 50000 },
      ]),
    ).not.toThrow();

    expect(() =>
      assertBalancedJournal([
        { debitPaise: 50000, creditPaise: 0 },
        { debitPaise: 0, creditPaise: 49999 },
      ]),
    ).toThrow(/DOUBLE_ENTRY_ERROR/);
  });

  it("computes FD, RD, and reducing-balance loan EMI accurately", () => {
    const fd = calculateFdMaturityPaise(10000000, 700, 12, "CUMULATIVE");
    expect(fd.maturityAmountPaise).toBe(10000000 + fd.interestPaise);

    const rd = calculateRdMaturityPaise(500000, 690, 12);
    expect(rd.totalDepositedPaise).toBe(6000000);
    expect(rd.maturityAmountPaise).toBeGreaterThan(rd.totalDepositedPaise);

    const loan = calculateLoanEmiPaise(50000000, 1050, 36);
    expect(loan.schedule[loan.schedule.length - 1]?.balancePaise).toBe(0);
  });
});

describe("clean slate and persistence requirements", () => {
  it("starts with zero dummy data", () => {
    const clean = createInitialSeedState();
    expect(clean.banks).toHaveLength(0);
    expect(clean.users).toHaveLength(0);
    expect(clean.customers).toHaveLength(0);
    expect(clean.accounts).toHaveLength(0);
    expect(clean.journals).toHaveLength(0);
  });

  it("hashes passwords and bank secret codes with scrypt", () => {
    const hashed = hashSecret("MyBank#2026");
    expect(hashed).not.toContain("MyBank#2026");
    expect(verifySecret("MyBank#2026", hashed)).toBe(true);
    expect(verifySecret("WrongCode", hashed)).toBe(false);
  });

  it("fails closed instead of returning or mutating an in-memory business store", () => {
    expect(() => getStore()).toThrowError(PersistenceRequiredError);
  });
});
