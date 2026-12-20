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
import {
  authenticateSandboxUser,
  completeBankOwnerSetup,
  createCustomerOnboarding,
  decideApproval,
  getPublicBankBranches,
  getStore,
  postDoubleEntryJournal,
  registerBankOwner,
  reverseJournalEntry,
} from "@/lib/bank-engine/store";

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

describe("clean slate, bank owner onboarding, and ledger invariants", () => {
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

  it("registers a bank owner with mobile, sets up bank + branch + IFSC, authenticates, and enforces ledger/maker-checker rules", () => {
    const owner = registerBankOwner({
      fullName: "Test Owner",
      identifier: "+91 9876543210",
      password: "OwnerPassword@1",
    });
    expect(owner.mobile).toBe("9876543210");
    expect(owner.email).toBeNull();
    expect(owner.onboardingComplete).toBe(false);

    const code = `TST${Math.floor(100 + Math.random() * 899)}`;
    const setup = completeBankOwnerSetup({
      userId: owner.id,
      bankName: "Test National Bank",
      bankCode: code,
      bankSecretCode: "SEC-9988",
      contactPhone: "022-4000-1000",
      address: "1 Main Street",
      city: "Mumbai",
      state: "Maharashtra",
      pinCode: "400001",
      firstBranch: {
        name: "Fort Main Branch",
        branchCode: "001",
        ifsc: "TNBK0000001",
        address: "1 Main Street",
        city: "Mumbai",
        state: "Maharashtra",
        pinCode: "400001",
      },
      accountTypes: [
        { code: "SAV", productTypeCode: "01", name: "Savings", category: "DEPOSIT", interestRatePercent: 3.5, minBalanceRupees: 1000 },
      ],
    });
    expect(setup.bank.code).toBe(code);
    expect(setup.branch.ifsc).toBe("TNBK0000001");
    expect(setup.branch.vaultBalancePaise).toBe(0);

    // Public branch lookup never leaks secret code hash
    const pub = getPublicBankBranches(code);
    expect(pub?.displayName).toBe("Test National Bank");
    expect(pub?.branches).toHaveLength(1);
    expect("secretCodeHash" in (pub as object)).toBe(false);

    // Wrong secret code rejected
    const badSecret = authenticateSandboxUser({
      identifier: "9876543210",
      password: "OwnerPassword@1",
      portal: "BANK_ADMIN",
      bankCode: code,
      branchId: setup.branch.id,
      bankSecretCode: "WRONG",
    });
    expect(badSecret.user).toBeUndefined();

    // Valid login succeeds using mobile + bank code + branch + bank secret code
    const goodAuth = authenticateSandboxUser({
      identifier: "9876543210",
      password: "OwnerPassword@1",
      portal: "BANK_ADMIN",
      bankCode: code,
      branchId: setup.branch.id,
      bankSecretCode: "SEC-9988",
    });
    expect(goodAuth.user?.id).toBe(owner.id);

    // Idempotent double-entry posting and reversal
    const key = `vitest-idem-${Date.now()}`;
    const j1 = postDoubleEntryJournal({
      bankId: setup.bank.id,
      branchId: setup.branch.id,
      idempotencyKey: key,
      channel: "SYSTEM",
      narration: "Unit test entry",
      postedBy: owner.displayName,
      lines: [
        { ledgerAccountCode: "1001", debitPaise: 25000, creditPaise: 0 },
        { ledgerAccountCode: "4001", debitPaise: 0, creditPaise: 25000 },
      ],
    });
    const j2 = postDoubleEntryJournal({
      bankId: setup.bank.id,
      branchId: setup.branch.id,
      idempotencyKey: key,
      channel: "SYSTEM",
      narration: "Duplicate key",
      postedBy: owner.displayName,
      lines: [
        { ledgerAccountCode: "1001", debitPaise: 25000, creditPaise: 0 },
        { ledgerAccountCode: "4001", debitPaise: 0, creditPaise: 25000 },
      ],
    });
    expect(j2.id).toBe(j1.id);
    const rev = reverseJournalEntry({
      bankId: setup.bank.id,
      journalId: j1.id,
      actorId: "checker-test",
      actorName: "Checker",
      reason: "Test reversal",
    });
    expect(rev.reversalOfId).toBe(j1.id);
    expect(j1.status).toBe("REVERSED");

    // Maker-checker blocks self-approval
    const prod = getStore().products.find((p) => p.bankId === setup.bank.id)!;
    const onboard = createCustomerOnboarding({
      bankId: setup.bank.id,
      branchId: setup.branch.id,
      fullName: "Asha Rao",
      customerType: "INDIVIDUAL",
      dob: "1995-03-10",
      gender: "Female",
      mobile: "9123456789",
      email: "asha@example.com",
      address: "Mumbai",
      occupation: "Engineer",
      panNumber: "ABCDE1234F",
      nomineeName: "Ravi Rao",
      nomineeRelation: "Brother",
      productId: prod.id,
      password: "Customer@2026",
      actorId: owner.id,
      actorName: owner.displayName,
    });
    expect(onboard.loginEnabled).toBe(true);

    // Customer login with valid Bank Code + Branch + Bank Secret Code + Account Number + password
    const custGood = authenticateSandboxUser({
      portal: "CUSTOMER",
      bankCode: code,
      branchId: setup.branch.id,
      bankSecretCode: "SEC-9988",
      accountNumber: onboard.account.accountNumber,
      password: "Customer@2026",
    });
    expect(custGood.user?.customerId).toBe(onboard.customer.id);

    // Wrong password rejected
    const custBadPass = authenticateSandboxUser({
      portal: "CUSTOMER",
      bankCode: code,
      branchId: setup.branch.id,
      bankSecretCode: "SEC-9988",
      accountNumber: onboard.account.accountNumber,
      password: "WrongPassword1",
    });
    expect(custBadPass.user).toBeUndefined();

    // Wrong branch rejected
    const custBadBranch = authenticateSandboxUser({
      portal: "CUSTOMER",
      bankCode: code,
      branchId: "branch-other-id",
      bankSecretCode: "SEC-9988",
      accountNumber: onboard.account.accountNumber,
      password: "Customer@2026",
    });
    expect(custBadBranch.user).toBeUndefined();
    expect("status" in custBadBranch ? custBadBranch.status : 0).toBe(403);

    expect(() =>
      decideApproval({
        bankId: setup.bank.id,
        approvalId: onboard.approval.id,
        decision: "APPROVED",
        comment: "Self approve attempt",
        actorId: owner.id,
        actorName: owner.displayName,
      }),
    ).toThrow(/SELF_APPROVAL_DENIED/);
  });
});
