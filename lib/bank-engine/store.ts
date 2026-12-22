import { randomUUID } from "node:crypto";
import { createZeroBalanceLedgerForBank } from "@/lib/bank-engine/seed";
import { hashSecret, normalizeIdentifier, verifySecret } from "@/lib/bank-engine/crypto";
import {
  assertBalancedJournal,
  calculateFdMaturityPaise,
  calculateLoanEmiPaise,
  calculateRdMaturityPaise,
  formatAccountNumber,
  isValidIfsc,
} from "@/lib/bank-engine/math";
import { assertNotSelfApproval, type Portal } from "@/lib/rbac/permissions";
import type {
  AccountFreezeMode,
  ApprovalRequestRecord,
  BankAccount,
  BankAppStoreState,
  BankingProduct,
  BankTenant,
  BeneficiaryRecord,
  BranchRecord,
  CardRecord,
  ChequeBookRecord,
  CustomerRecord,
  DemandDraftRecord,
  DepositRecord,
  DisputeRecord,
  EmployeeRecord,
  JournalEntry,
  LoanRecord,
  SandboxUser,
} from "@/lib/bank-engine/types";

export class PersistenceRequiredError extends Error {
  readonly code = "PERSISTENCE_REQUIRED";

  constructor() {
    super("This legacy in-memory workflow is disabled. Use a PostgreSQL-backed repository.");
    this.name = "PersistenceRequiredError";
  }
}

export function getStore(): BankAppStoreState {
  throw new PersistenceRequiredError();
}

function addAudit(
  store: BankAppStoreState,
  entry: {
    bankId: string | null;
    branchId?: string | null;
    actorId: string;
    actorName: string;
    action: string;
    resourceType: string;
    resourceId: string;
    outcome?: "SUCCESS" | "DENIED" | "FAILED";
    reason?: string;
  },
) {
  store.auditLogs.unshift({
    id: `aud-${randomUUID().slice(0, 8)}`,
    bankId: entry.bankId,
    branchId: entry.branchId ?? null,
    actorId: entry.actorId,
    actorName: entry.actorName,
    action: entry.action,
    resourceType: entry.resourceType,
    resourceId: entry.resourceId,
    outcome: entry.outcome ?? "SUCCESS",
    reason: entry.reason ?? "",
    requestId: `req-${randomUUID().slice(0, 8)}`,
    timestamp: new Date().toISOString(),
  });
}

function addNotification(
  store: BankAppStoreState,
  n: { bankId: string | null; userId: string; title: string; body: string; channel?: "IN_APP" | "EMAIL_SANDBOX" | "SMS_SANDBOX" },
) {
  store.notifications.unshift({
    id: `ntf-${randomUUID().slice(0, 8)}`,
    bankId: n.bankId,
    userId: n.userId,
    channel: n.channel ?? "IN_APP",
    title: n.title,
    body: n.body,
    read: false,
    createdAt: new Date().toISOString(),
  });
}

export function getPublicBankBranches(bankCode: string): {
  bankCode: string;
  displayName: string;
  branches: Array<{ id: string; name: string; branchCode: string; city: string }>;
} | null {
  const store = getStore();
  const code = bankCode.trim().toUpperCase();
  if (!code) return null;
  const bank = store.banks.find((b) => b.code.toUpperCase() === code && b.status === "ACTIVE");
  if (!bank) return null;
  return {
    bankCode: bank.code,
    displayName: bank.displayName,
    branches: store.branches
      .filter((b) => b.bankId === bank.id && b.status === "ACTIVE")
      .map((b) => ({ id: b.id, name: b.name, branchCode: b.branchCode, city: b.city })),
  };
}

export function registerBankOwner(input: {
  fullName: string;
  identifier: string;
  password: string;
}): SandboxUser {
  const store = getStore();
  const { email, mobile } = normalizeIdentifier(input.identifier);
  if (!email && !mobile) {
    throw new Error("Please enter a valid email address or mobile number (10–15 digits).");
  }
  const exists = store.users.some(
    (u) =>
      (email && u.email?.toLowerCase() === email) ||
      (mobile && u.mobile && u.mobile.replace(/\D/g, "").slice(-10) === mobile),
  );
  if (exists) {
    throw new Error("An account with this email or mobile number already exists.");
  }
  const user: SandboxUser = {
    id: `usr-${randomUUID().slice(0, 10)}`,
    bankId: null,
    email,
    mobile,
    passwordHash: hashSecret(input.password),
    displayName: input.fullName.trim(),
    portal: "BANK_ADMIN",
    roleCodes: ["BankAdministrator"],
    branchId: null,
    customerId: null,
    employeeId: null,
    onboardingComplete: false,
  };
  store.users.unshift(user);
  addAudit(store, {
    bankId: null,
    actorId: user.id,
    actorName: user.displayName,
    action: "AUTH.BANK_OWNER_REGISTERED",
    resourceType: "USER",
    resourceId: user.id,
    reason: email ? "Registered with email" : "Registered with mobile",
  });
  return user;
}

export interface AccountTypeInput {
  code: string;
  productTypeCode: string;
  name: string;
  category: "DEPOSIT" | "LENDING" | "CARD" | "OTHER";
  interestRatePercent: number;
  minBalanceRupees: number;
}

export function completeBankOwnerSetup(input: {
  userId: string;
  bankName: string;
  legalName?: string;
  bankCode: string;
  bankSecretCode: string;
  contactPhone: string;
  contactEmail?: string;
  address: string;
  city: string;
  state: string;
  pinCode: string;
  brandColor?: string;
  logoText?: string;
  firstBranch: {
    name: string;
    branchCode: string;
    ifsc: string;
    micr?: string;
    address: string;
    city: string;
    district?: string;
    state: string;
    pinCode: string;
    contactPhone?: string;
    managerName?: string;
  };
  accountTypes: AccountTypeInput[];
  numberingFormat?: {
    branchPrefixDigits: number;
    productCodeDigits: number;
    internalPrefix: string;
    sequenceDigits: number;
  };
}): { bank: BankTenant; branch: BranchRecord; user: SandboxUser } {
  const store = getStore();
  const user = store.users.find((u) => u.id === input.userId);
  if (!user) throw new Error("User account not found. Please sign in again.");
  if (user.bankId && user.onboardingComplete) {
    throw new Error("Bank setup has already been completed for this account.");
  }

  const bankCode = input.bankCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (bankCode.length < 3 || bankCode.length > 12) {
    throw new Error("Bank code must be 3–12 letters or digits (e.g., APEX, HDFC1).");
  }
  if (store.banks.some((b) => b.code.toUpperCase() === bankCode)) {
    throw new Error("This bank code is already registered. Please choose a different bank code.");
  }
  if (input.bankSecretCode.trim().length < 4) {
    throw new Error("Bank secret code must be at least 4 characters.");
  }

  const ifsc = input.firstBranch.ifsc.trim().toUpperCase();
  if (!isValidIfsc(ifsc)) {
    throw new Error("Invalid IFSC format. Must be 11 characters: 4 letters, '0', then 6 alphanumeric chars (e.g. APEX0000001).");
  }

  const now = new Date().toISOString();
  const bankId = `bank-${bankCode.toLowerCase()}-${randomUUID().slice(0, 6)}`;
  const ifscPrefix = ifsc.slice(0, 4);
  const initials =
    input.logoText?.trim().toUpperCase().slice(0, 4) ||
    input.bankName
      .trim()
      .split(/\s+/)
      .slice(0, 3)
      .map((w) => w[0])
      .join("")
      .toUpperCase()
      .slice(0, 3);

  const bank: BankTenant = {
    id: bankId,
    code: bankCode,
    legalName: (input.legalName || `${input.bankName.trim()} Limited`).trim(),
    displayName: input.bankName.trim(),
    ifscPrefix,
    currency: "INR",
    timezone: "Asia/Kolkata",
    brandColor: input.brandColor?.trim() || "#0f3d6e",
    logoText: initials || bankCode.slice(0, 3),
    contactPhone: input.contactPhone.trim(),
    contactEmail: input.contactEmail?.trim().toLowerCase() || user.email || "",
    hqAddress: input.address.trim(),
    city: input.city.trim(),
    state: input.state.trim(),
    pinCode: input.pinCode.trim(),
    secretCodeHash: hashSecret(input.bankSecretCode.trim()),
    status: "ACTIVE",
    infraMode: "SHARED_RLS",
    numberingFormat: {
      version: 1,
      branchPrefixDigits: Math.min(5, Math.max(2, Number(input.numberingFormat?.branchPrefixDigits ?? 3))),
      productCodeDigits: Math.min(4, Math.max(2, Number(input.numberingFormat?.productCodeDigits ?? 2))),
      internalPrefix: (input.numberingFormat?.internalPrefix ?? "00").replace(/\D/g, "").slice(0, 4),
      sequenceDigits: Math.min(10, Math.max(4, Number(input.numberingFormat?.sequenceDigits ?? 6))),
      updatedAt: now,
      updatedBy: user.displayName,
    },
    createdAt: now,
  };
  store.banks.unshift(bank);

  const rawBranchCode = input.firstBranch.branchCode.trim().toUpperCase();
  const branchPrefix = rawBranchCode.replace(/\D/g, "").padStart(bank.numberingFormat.branchPrefixDigits, "0").slice(-bank.numberingFormat.branchPrefixDigits) || "001";
  const branch: BranchRecord = {
    id: `br-${randomUUID().slice(0, 8)}`,
    bankId,
    branchCode: rawBranchCode,
    prefix: branchPrefix,
    ifsc,
    micr: (input.firstBranch.micr ?? "").trim(),
    name: input.firstBranch.name.trim(),
    address: input.firstBranch.address.trim(),
    city: input.firstBranch.city.trim(),
    district: (input.firstBranch.district || input.firstBranch.city).trim(),
    state: input.firstBranch.state.trim(),
    pinCode: input.firstBranch.pinCode.trim(),
    managerName: (input.firstBranch.managerName || user.displayName).trim(),
    contactPhone: (input.firstBranch.contactPhone || input.contactPhone).trim(),
    status: "ACTIVE",
    dayStatus: "OPEN",
    dayOpenedAt: now,
    vaultBalancePaise: 0,
  };
  store.branches.push(branch);

  // Zero-balance chart of accounts (no dummy money!)
  store.ledgerAccounts.push(...createZeroBalanceLedgerForBank(bankId));

  // Create owner's configured account types & products
  const validTypes = input.accountTypes.filter((t) => t.name.trim() && t.code.trim());
  for (const t of validTypes) {
    store.products.push({
      id: `${bankId}-prod-${randomUUID().slice(0, 6)}`,
      bankId,
      code: t.code.trim().toUpperCase(),
      productTypeCode: t.productTypeCode.trim().padStart(bank.numberingFormat.productCodeDigits, "0").slice(-bank.numberingFormat.productCodeDigits),
      name: t.name.trim(),
      category: t.category,
      eligibility: t.category === "LENDING" ? "KYC verified & credit review" : "Valid KYC & PAN/Form 60",
      minBalancePaise: Math.max(0, Math.round(Number(t.minBalanceRupees || 0) * 100)),
      maxBalancePaise: 50000000000,
      interestRateBps: Math.max(0, Math.round(Number(t.interestRatePercent || 0) * 100)),
      calcMethod: t.category === "LENDING" ? "REDUCING_BALANCE" : t.category === "DEPOSIT" ? "DAILY_BALANCE" : "FIXED_FEE",
      interestFrequency: t.category === "LENDING" ? "MONTHLY" : t.category === "DEPOSIT" ? "QUARTERLY" : "NONE",
      feePaise: 0,
      tenureMonthsMin: t.category === "LENDING" ? 6 : 0,
      tenureMonthsMax: t.category === "LENDING" ? 360 : 120,
      dailyTxLimitPaise: 50000000,
      requiredDocs: ["PAN", "Aadhaar", "Photo", "Signature"],
      approvalRequired: true,
      status: "ACTIVE",
      version: 1,
      updatedAt: now,
    });
  }

  // Default maker-checker workflow rules
  store.workflowRules.push(
    { id: `wf-${randomUUID().slice(0, 6)}`, bankId, actionType: "ACCOUNT_OPEN", levelsRequired: 1, minAmountPaise: 0, slaHours: 24, checkerRole: "BranchManager", enabled: true },
    { id: `wf-${randomUUID().slice(0, 6)}`, bankId, actionType: "KYC_VERIFY", levelsRequired: 1, minAmountPaise: 0, slaHours: 12, checkerRole: "BranchManager", enabled: true },
    { id: `wf-${randomUUID().slice(0, 6)}`, bankId, actionType: "LOAN_APPROVAL", levelsRequired: 2, minAmountPaise: 50000000, slaHours: 48, checkerRole: "HOBankAdmin", enabled: true },
    { id: `wf-${randomUUID().slice(0, 6)}`, bankId, actionType: "JOURNAL_REVERSAL", levelsRequired: 2, minAmountPaise: 0, slaHours: 8, checkerRole: "HOBankAdmin", enabled: true },
  );

  // Create Bank Owner employee record
  const empId = `emp-${randomUUID().slice(0, 8)}`;
  store.employees.push({
    id: empId,
    bankId,
    employeeNo: "EMP-001",
    fullName: user.displayName,
    username: (user.email ?? user.mobile ?? "owner").split("@")[0].replace(/[^a-z0-9_]/gi, ""),
    email: user.email ?? "",
    mobile: user.mobile ?? input.contactPhone.trim(),
    department: "Executive / Board",
    designation: "Bank Owner / Administrator",
    roleCode: "BankAdministrator",
    branchId: branch.id,
    signatureSerialNo: `SIG-${branch.prefix}-0001`,
    joiningDate: now.slice(0, 10),
    status: "ACTIVE",
    approvalLimitPaise: 1000000000,
    createdBy: user.displayName,
    approvedBy: user.displayName,
    transferHistory: [],
    promotionHistory: [],
  });

  store.bankAdmins.push({
    id: `ba-${randomUUID().slice(0, 6)}`,
    bankId,
    fullName: user.displayName,
    username: (user.email ?? user.mobile ?? "owner").split("@")[0],
    email: user.email ?? "",
    mobile: user.mobile ?? input.contactPhone.trim(),
    designation: "Bank Owner / Administrator",
    roleCode: "BankAdministrator",
    mfaEnabled: false,
    inviteTokenPreview: "OWNER-ACTIVE",
    status: "ACTIVE",
    createdAt: now,
  });

  // Update owner user record
  user.bankId = bankId;
  user.branchId = branch.id;
  user.employeeId = empId;
  user.onboardingComplete = true;

  addAudit(store, {
    bankId,
    branchId: branch.id,
    actorId: user.id,
    actorName: user.displayName,
    action: "BANK.ONBOARDING_COMPLETED",
    resourceType: "BANK_TENANT",
    resourceId: bank.code,
    reason: `Bank launched with first branch ${branch.name} (${branch.ifsc})`,
  });

  return { bank, branch, user };
}

export function authenticateSandboxUser(input: {
  identifier?: string;
  accountNumber?: string;
  password: string;
  portal: Portal;
  bankCode?: string;
  branchId?: string;
  bankSecretCode?: string;
}): { user: SandboxUser; error?: undefined } | { user?: undefined; error: string; status: number } {
  const store = getStore();

  if (input.portal === "PLATFORM") {
    const { email, mobile } = normalizeIdentifier(input.identifier ?? "");
    if (!email && !mobile) {
      return { error: "Enter a valid email address or mobile number.", status: 400 };
    }
    const matchesIdentifier = (u: SandboxUser) =>
      (email && u.email?.toLowerCase() === email) ||
      (mobile && u.mobile && u.mobile.replace(/\D/g, "").slice(-10) === mobile);
    const user = store.users.find((u) => matchesIdentifier(u) && u.portal === "PLATFORM");
    if (!user || !verifySecret(input.password, user.passwordHash)) {
      return { error: "Invalid email/mobile or password.", status: 401 };
    }
    return { user };
  }

  const code = (input.bankCode ?? "").trim().toUpperCase();
  if (!code) {
    return { error: "Bank code is required.", status: 400 };
  }
  const bank = store.banks.find((b) => b.code.toUpperCase() === code && b.status === "ACTIVE");
  if (!bank) {
    return { error: `No active bank found with code "${code}".`, status: 401 };
  }

  // Verify bank-only secret code when configured on the bank
  if (bank.secretCodeHash && !verifySecret((input.bankSecretCode ?? "").trim(), bank.secretCodeHash)) {
    return { error: "Invalid bank secret code.", status: 401 };
  }

  // Customer login via Account Number (primary/first account at the selected branch)
  const accountNumber = (input.accountNumber ?? "").trim();
  if (input.portal === "CUSTOMER" && accountNumber) {
    const account = store.accounts.find(
      (a) => a.bankId === bank.id && a.accountNumber === accountNumber,
    );
    if (!account) {
      return { error: "No account found with this account number at the selected bank.", status: 401 };
    }
    if (input.branchId && account.homeBranchId !== input.branchId) {
      return { error: "This account is not held at the selected branch.", status: 403 };
    }
    const user = store.users.find(
      (u) => u.bankId === bank.id && u.portal === "CUSTOMER" && u.customerId === account.customerId,
    );
    if (!user) {
      return {
        error: "Internet banking password has not been set for this account yet. Please contact your branch employee.",
        status: 401,
      };
    }
    if (!verifySecret(input.password, user.passwordHash)) {
      return { error: "Invalid account number or password.", status: 401 };
    }
    return { user };
  }

  const { email, mobile } = normalizeIdentifier(input.identifier ?? "");
  if (!email && !mobile) {
    return {
      error:
        input.portal === "CUSTOMER"
          ? "Enter your account number."
          : "Enter a valid email address or mobile number.",
      status: 400,
    };
  }

  const matchesIdentifier = (u: SandboxUser) =>
    (email && u.email?.toLowerCase() === email) ||
    (mobile && u.mobile && u.mobile.replace(/\D/g, "").slice(-10) === mobile);

  const user = store.users.find(
    (u) => matchesIdentifier(u) && u.bankId === bank.id && u.portal === input.portal,
  );
  if (!user || !verifySecret(input.password, user.passwordHash)) {
    return { error: "Invalid email/mobile or password for this portal.", status: 401 };
  }

  // Validate selected branch when provided (Bank Admin / Head Office can access any branch of their bank)
  if (input.branchId && input.portal === "BRANCH" && user.branchId && user.branchId !== input.branchId) {
    return { error: "This user is not assigned to the selected branch.", status: 403 };
  }

  return { user };
}

export function findSandboxUser(email: string, portal: Portal, tenantCode?: string): SandboxUser | null {
  const store = getStore();
  const { email: normEmail, mobile: normMobile } = normalizeIdentifier(email);
  if (!normEmail && !normMobile) return null;
  const matches = (u: SandboxUser) =>
    (normEmail && u.email?.toLowerCase() === normEmail) ||
    (normMobile && u.mobile && u.mobile.replace(/\D/g, "").slice(-10) === normMobile);

  if (portal === "PLATFORM") {
    return store.users.find((u) => matches(u) && u.portal === "PLATFORM") ?? null;
  }
  const bank = tenantCode
    ? store.banks.find((b) => b.code.toUpperCase() === tenantCode.trim().toUpperCase())
    : null;
  if (!bank || bank.status !== "ACTIVE") return null;
  return (
    store.users.find((u) => matches(u) && u.bankId === bank.id && u.portal === portal) ?? null
  );
}

export function postDoubleEntryJournal(params: {
  bankId: string;
  branchId: string;
  idempotencyKey: string;
  channel: JournalEntry["channel"];
  narration: string;
  postedBy: string;
  lines: Array<{
    ledgerAccountCode: string;
    accountId?: string;
    accountNumber?: string;
    debitPaise: number;
    creditPaise: number;
  }>;
  reversalOfId?: string | null;
}): JournalEntry {
  const store = getStore();
  const existing = store.journals.find(
    (j) => j.bankId === params.bankId && j.idempotencyKey === params.idempotencyKey,
  );
  if (existing) return existing;

  assertBalancedJournal(params.lines);

  const builtLines = params.lines.map((line) => {
    const gl = store.ledgerAccounts.find(
      (g) => g.bankId === params.bankId && g.code === line.ledgerAccountCode,
    );
    if (!gl) {
      throw new Error(`Ledger account ${line.ledgerAccountCode} not found for bank ${params.bankId}`);
    }
    return {
      id: `jl-${randomUUID().slice(0, 8)}`,
      ledgerAccountCode: gl.code,
      ledgerAccountName: gl.name,
      accountNumber: line.accountNumber,
      debitPaise: line.debitPaise,
      creditPaise: line.creditPaise,
    };
  });

  // Update GL & sub-ledger balances atomically
  for (const line of params.lines) {
    const gl = store.ledgerAccounts.find(
      (g) => g.bankId === params.bankId && g.code === line.ledgerAccountCode,
    )!;
    const isDebitNormal = gl.type === "ASSET" || gl.type === "EXPENSE";
    gl.balancePaise += isDebitNormal
      ? line.debitPaise - line.creditPaise
      : line.creditPaise - line.debitPaise;

    if (line.accountId) {
      const acc = store.accounts.find((a) => a.id === line.accountId && a.bankId === params.bankId);
      if (acc) {
        acc.ledgerBalancePaise += line.creditPaise - line.debitPaise;
      }
    }
  }

  const journal: JournalEntry = {
    id: `jrn-${randomUUID().slice(0, 8)}`,
    bankId: params.bankId,
    branchId: params.branchId,
    reference: `TXN-${new Date().toISOString().slice(0, 10).replaceAll("-", "")}-${Math.floor(100 + Math.random() * 900)}`,
    idempotencyKey: params.idempotencyKey,
    channel: params.channel,
    narration: params.narration,
    postedAt: new Date().toISOString(),
    postedBy: params.postedBy,
    status: "POSTED",
    reversalOfId: params.reversalOfId ?? null,
    lines: builtLines,
  };
  store.journals.unshift(journal);
  return journal;
}

export function reverseJournalEntry(params: {
  bankId: string;
  journalId: string;
  actorId: string;
  actorName: string;
  reason: string;
}): JournalEntry {
  const store = getStore();
  const original = store.journals.find((j) => j.id === params.journalId && j.bankId === params.bankId);
  if (!original) throw new Error("Journal entry not found.");
  if (original.status === "REVERSED") throw new Error("Journal entry is already reversed.");

  const reversedLines = original.lines.map((l) => {
    const acc = l.accountNumber
      ? store.accounts.find((a) => a.bankId === params.bankId && a.accountNumber === l.accountNumber)
      : undefined;
    return {
      ledgerAccountCode: l.ledgerAccountCode,
      accountId: acc?.id,
      accountNumber: l.accountNumber,
      debitPaise: l.creditPaise,
      creditPaise: l.debitPaise,
    };
  });

  const compensating = postDoubleEntryJournal({
    bankId: params.bankId,
    branchId: original.branchId,
    idempotencyKey: `rev-${original.id}`,
    channel: "SYSTEM",
    narration: `REVERSAL of ${original.reference}: ${params.reason}`,
    postedBy: params.actorName,
    reversalOfId: original.id,
    lines: reversedLines,
  });
  original.status = "REVERSED";

  addAudit(store, {
    bankId: params.bankId,
    branchId: original.branchId,
    actorId: params.actorId,
    actorName: params.actorName,
    action: "LEDGER.JOURNAL_REVERSED",
    resourceType: "JOURNAL",
    resourceId: original.reference,
    reason: params.reason,
  });
  return compensating;
}

export function provisionBankTenant(input: {
  code: string;
  legalName: string;
  displayName: string;
  ifscPrefix: string;
  infraMode: "SHARED_RLS" | "DEDICATED_POSTGRES";
  actorId: string;
  actorName: string;
}): BankTenant {
  const store = getStore();
  const code = input.code.trim().toUpperCase();
  const ifscPrefix = input.ifscPrefix.trim().toUpperCase().slice(0, 4);
  if (store.banks.some((b) => b.code === code)) {
    throw new Error("A bank tenant with this code already exists.");
  }
  const id = `bank-${code.toLowerCase()}-${randomUUID().slice(0, 4)}`;
  const bank: BankTenant = {
    id,
    code,
    legalName: input.legalName.trim(),
    displayName: input.displayName.trim(),
    ifscPrefix: ifscPrefix.padEnd(4, "X"),
    currency: "INR",
    timezone: "Asia/Kolkata",
    brandColor: "#0f3d6e",
    logoText: code.slice(0, 3),
    status: "ACTIVE",
    infraMode: input.infraMode,
    numberingFormat: {
      version: 1,
      branchPrefixDigits: 3,
      productCodeDigits: 2,
      internalPrefix: "00",
      sequenceDigits: 6,
      updatedAt: new Date().toISOString(),
      updatedBy: input.actorName,
    },
    createdAt: new Date().toISOString(),
  };
  store.banks.unshift(bank);
  // Seed GL accounts for new tenant
  store.ledgerAccounts.push(
    { id: `${id}-gl-1001`, bankId: id, code: "1001", name: "Cash & Branch Vault", type: "ASSET", balancePaise: 0 },
    { id: `${id}-gl-1002`, bankId: id, code: "1002", name: "RBI / Clearing Settlement Suspense", type: "ASSET", balancePaise: 0 },
    { id: `${id}-gl-2001`, bankId: id, code: "2001", name: "Customer Demand Deposits", type: "LIABILITY", balancePaise: 0 },
  );
  addAudit(store, {
    bankId: null,
    actorId: input.actorId,
    actorName: input.actorName,
    action: "PLATFORM.TENANT_PROVISIONED",
    resourceType: "BANK_TENANT",
    resourceId: code,
    reason: `Infra mode: ${input.infraMode}`,
  });
  return bank;
}

export function createBranch(input: {
  bankId: string;
  branchCode: string;
  prefix: string;
  ifsc: string;
  micr: string;
  name: string;
  address: string;
  city: string;
  district: string;
  state: string;
  pinCode: string;
  managerName: string;
  contactPhone: string;
  actorId: string;
  actorName: string;
}): BranchRecord {
  const store = getStore();
  const ifsc = input.ifsc.trim().toUpperCase();
  if (!isValidIfsc(ifsc)) {
    throw new Error("Invalid IFSC format. Must be 11 characters: 4 letters, '0', then 6 alphanumeric chars (e.g. BSYN0000105).");
  }
  if (store.branches.some((b) => b.bankId === input.bankId && (b.ifsc === ifsc || b.branchCode === input.branchCode.toUpperCase()))) {
    throw new Error("A branch with this IFSC or branch code already exists.");
  }
  const branch: BranchRecord = {
    id: `br-${randomUUID().slice(0, 8)}`,
    bankId: input.bankId,
    branchCode: input.branchCode.trim().toUpperCase(),
    prefix: input.prefix.trim().padStart(3, "0").slice(0, 3),
    ifsc,
    micr: input.micr.trim(),
    name: input.name.trim(),
    address: input.address.trim(),
    city: input.city.trim(),
    district: input.district.trim(),
    state: input.state.trim(),
    pinCode: input.pinCode.trim(),
    managerName: input.managerName.trim(),
    contactPhone: input.contactPhone.trim(),
    status: "ACTIVE",
    dayStatus: "OPEN",
    dayOpenedAt: new Date().toISOString(),
    vaultBalancePaise: 0,
  };
  store.branches.push(branch);
  addAudit(store, {
    bankId: input.bankId,
    branchId: branch.id,
    actorId: input.actorId,
    actorName: input.actorName,
    action: "BRANCH.CREATED",
    resourceType: "BRANCH",
    resourceId: branch.ifsc,
    reason: branch.name,
  });
  return branch;
}

export function generateNextAccountNumber(bankId: string, branchId: string, productTypeCode: string): string {
  const store = getStore();
  const bank = store.banks.find((b) => b.id === bankId);
  const branch = store.branches.find((b) => b.id === branchId && b.bankId === bankId);
  if (!bank || !branch) throw new Error("Invalid bank or branch for account numbering.");
  const key = `${bankId}:${branch.prefix}:${productTypeCode}`;
  const next = (store.accountSequences[key] ?? 0) + 1;
  store.accountSequences[key] = next;
  return formatAccountNumber({
    branchPrefix: branch.prefix,
    productTypeCode: productTypeCode.padStart(bank.numberingFormat.productCodeDigits, "0"),
    internalPrefix: bank.numberingFormat.internalPrefix,
    sequenceDigits: bank.numberingFormat.sequenceDigits,
    sequence: next,
  });
}

export function createCustomerOnboarding(input: {
  bankId: string;
  branchId: string;
  fullName: string;
  customerType: CustomerRecord["customerType"];
  dob: string;
  gender: string;
  mobile: string;
  email: string;
  address: string;
  occupation: string;
  panNumber: string;
  nomineeName: string;
  nomineeRelation: string;
  productId: string;
  password?: string;
  actorId: string;
  actorName: string;
}): {
  customer: CustomerRecord;
  account: BankAccount;
  approval: ApprovalRequestRecord;
  loginEnabled: boolean;
} {
  const store = getStore();
  const initialPassword = input.password?.trim() ?? "";
  if (initialPassword.length > 0 && initialPassword.length < 8) {
    throw new Error("Customer login password must be at least 8 characters.");
  }
  const pan = input.panNumber.trim().toUpperCase();
  const panMasked = pan.length >= 4 ? `${pan.slice(0, 2)}•••••${pan.slice(-3)}` : "•••••";
  const branch = store.branches.find((b) => b.id === input.branchId && b.bankId === input.bankId);
  const product = store.products.find((p) => p.id === input.productId && p.bankId === input.bankId);
  if (!branch || !product) throw new Error("Invalid branch or banking product.");

  const bank = store.banks.find((b) => b.id === input.bankId)!;
  const custSeq = store.customers.filter((c) => c.bankId === input.bankId).length + 101;
  const customer: CustomerRecord = {
    id: `cust-${randomUUID().slice(0, 8)}`,
    bankId: input.bankId,
    customerNo: `${bank.logoText}-CUST-${String(custSeq).padStart(6, "0")}`,
    userId: `user-${randomUUID().slice(0, 8)}`,
    fullName: input.fullName.trim(),
    customerType: input.customerType,
    dob: input.dob,
    gender: input.gender,
    mobile: input.mobile.trim(),
    email: input.email.trim().toLowerCase(),
    address: input.address.trim(),
    permanentAddress: input.address.trim(),
    occupation: input.occupation.trim(),
    annualIncomePaise: 120000000,
    panMasked,
    kycStatus: "PENDING",
    riskClass: "LOW",
    signatureSerialNo: `CSIG-${branch.prefix}-${Math.floor(1000 + Math.random() * 8999)}`,
    photoRef: `private://${bank.code.toLowerCase()}/kyc/${custSeq}/photo.enc`,
    nomineeName: input.nomineeName.trim(),
    nomineeRelation: input.nomineeRelation.trim(),
    homeBranchId: branch.id,
    status: "KYC_PENDING",
    isSynthetic: true,
    createdAt: new Date().toISOString(),
    createdBy: input.actorName,
    approvedBy: null,
  };
  store.customers.unshift(customer);

  const accountNumber = generateNextAccountNumber(input.bankId, branch.id, product.productTypeCode);
  const account: BankAccount = {
    id: `acc-${randomUUID().slice(0, 8)}`,
    bankId: input.bankId,
    customerId: customer.id,
    homeBranchId: branch.id,
    openingBranchId: branch.id,
    servicingBranchId: branch.id,
    productId: product.id,
    productCode: product.code,
    productName: product.name,
    accountNumber,
    ifsc: branch.ifsc,
    currency: bank.currency,
    ledgerBalancePaise: 0,
    holdBalancePaise: 0,
    lienBalancePaise: 0,
    status: "PENDING_APPROVAL",
    freezeMode: "NONE",
    deceasedClaimStatus: "NONE",
    openedAt: new Date().toISOString(),
  };
  store.accounts.unshift(account);

  const approval: ApprovalRequestRecord = {
    id: `apr-${randomUUID().slice(0, 8)}`,
    bankId: input.bankId,
    branchId: branch.id,
    actionType: "ACCOUNT_OPEN",
    title: `Account Opening — ${customer.fullName}`,
    summary: `${product.name} (${accountNumber}) at ${branch.name}. Signature serial ${customer.signatureSerialNo}.`,
    amountPaise: null,
    entityType: "ACCOUNT",
    entityId: account.id,
    makerUserId: input.actorId,
    makerName: input.actorName,
    status: "PENDING",
    checkerUserId: null,
    checkerName: null,
    comment: null,
    slaHours: 24,
    createdAt: new Date().toISOString(),
    decidedAt: null,
  };
  store.approvals.unshift(approval);

  let loginEnabled = false;
  if (initialPassword.length >= 8) {
    const normalized = normalizeIdentifier(customer.mobile);
    store.users.unshift({
      id: customer.userId,
      bankId: input.bankId,
      email: customer.email || null,
      mobile: normalized.mobile,
      passwordHash: hashSecret(initialPassword),
      displayName: customer.fullName,
      portal: "CUSTOMER",
      roleCodes: customer.customerType === "CORPORATE" ? ["CorporateCustomer"] : ["RetailCustomer"],
      branchId: branch.id,
      customerId: customer.id,
      employeeId: null,
      onboardingComplete: true,
    });
    loginEnabled = true;
  }

  addAudit(store, {
    bankId: input.bankId,
    branchId: branch.id,
    actorId: input.actorId,
    actorName: input.actorName,
    action: "CUSTOMER.ONBOARDING_SUBMITTED",
    resourceType: "CUSTOMER",
    resourceId: customer.customerNo,
    reason: `Submitted account opening ${accountNumber} for checker approval${loginEnabled ? " (customer login password set)" : ""}`,
  });

  return { customer, account, approval, loginEnabled };
}

export function decideApproval(input: {
  bankId: string;
  approvalId: string;
  decision: "APPROVED" | "REJECTED";
  comment: string;
  actorId: string;
  actorName: string;
}): ApprovalRequestRecord {
  const store = getStore();
  const req = store.approvals.find((a) => a.id === input.approvalId && a.bankId === input.bankId);
  if (!req) throw new Error("Approval request not found.");
  if (req.status !== "PENDING") throw new Error("Approval request already decided.");

  // Enforce maker != checker on restricted requests!
  assertNotSelfApproval(input.actorId, req.makerUserId, req.actionType);

  req.status = input.decision;
  req.checkerUserId = input.actorId;
  req.checkerName = input.actorName;
  req.comment = input.comment.trim() || (input.decision === "APPROVED" ? "Approved after verification." : "Rejected.");
  req.decidedAt = new Date().toISOString();

  if (input.decision === "APPROVED") {
    if (req.actionType === "KYC_VERIFY") {
      const c = store.customers.find((x) => x.id === req.entityId && x.bankId === input.bankId);
      if (c) {
        c.kycStatus = "VERIFIED";
        c.status = "ACTIVE";
        c.approvedBy = input.actorName;
      }
    } else if (req.actionType === "ACCOUNT_OPEN") {
      const a = store.accounts.find((x) => x.id === req.entityId && x.bankId === input.bankId);
      if (a) {
        a.status = "ACTIVE";
        const c = store.customers.find((x) => x.id === a.customerId);
        if (c) {
          c.kycStatus = "VERIFIED";
          c.status = "ACTIVE";
          c.approvedBy = input.actorName;
        }
      }
    } else if (req.actionType === "LOAN_APPROVAL") {
      const ln = store.loans.find((x) => x.id === req.entityId && x.bankId === input.bankId);
      if (ln) ln.status = "APPROVED";
    } else if (req.actionType === "EMPLOYEE_PROMOTION") {
      const emp = store.employees.find((x) => x.id === req.entityId && x.bankId === input.bankId);
      if (emp) {
        emp.promotionHistory.push({
          fromDesignation: emp.designation,
          toDesignation: "Customer Service Executive",
          effectiveDate: new Date().toISOString().slice(0, 10),
          approvedBy: input.actorName,
        });
        emp.designation = "Customer Service Executive";
      }
    }
  } else {
    if (req.actionType === "KYC_VERIFY") {
      const c = store.customers.find((x) => x.id === req.entityId && x.bankId === input.bankId);
      if (c) c.kycStatus = "REJECTED";
    } else if (req.actionType === "LOAN_APPROVAL") {
      const ln = store.loans.find((x) => x.id === req.entityId && x.bankId === input.bankId);
      if (ln) ln.status = "REJECTED";
    }
  }

  addAudit(store, {
    bankId: input.bankId,
    branchId: req.branchId,
    actorId: input.actorId,
    actorName: input.actorName,
    action: `APPROVAL.${input.decision}`,
    resourceType: req.entityType,
    resourceId: req.entityId,
    reason: req.comment ?? "",
  });

  addNotification(store, {
    bankId: input.bankId,
    userId: req.makerUserId,
    title: `${req.title} — ${input.decision}`,
    body: req.comment ?? "",
  });

  return req;
}

export function performCustomerTransfer(input: {
  bankId: string;
  customerId: string;
  fromAccountId: string;
  toLabel: string;
  toAccountNumber?: string;
  amountPaise: number;
  rail: "INTERNAL" | "NEFT_SANDBOX" | "RTGS_SANDBOX" | "IMPS_SANDBOX" | "UPI_SANDBOX";
  narration: string;
  idempotencyKey: string;
  actorName: string;
}): JournalEntry {
  const store = getStore();
  if (input.amountPaise <= 0) throw new Error("Transfer amount must be positive.");
  const from = store.accounts.find(
    (a) => a.id === input.fromAccountId && a.bankId === input.bankId && a.customerId === input.customerId,
  );
  if (!from) throw new Error("Source account not found.");
  if (from.status !== "ACTIVE") throw new Error("Source account is not active.");
  if (from.freezeMode === "DEBIT_FREEZE" || from.freezeMode === "FULL_FREEZE") {
    throw new Error(`Account has ${from.freezeMode.replaceAll("_", " ")} enabled.`);
  }
  const available = from.ledgerBalancePaise - from.holdBalancePaise - from.lienBalancePaise;
  if (input.amountPaise > available) throw new Error("Insufficient available balance.");

  const toInternal = input.toAccountNumber
    ? store.accounts.find((a) => a.bankId === input.bankId && a.accountNumber === input.toAccountNumber)
    : undefined;

  const lines = toInternal
    ? [
        { ledgerAccountCode: "2001", accountId: from.id, accountNumber: from.accountNumber, debitPaise: input.amountPaise, creditPaise: 0 },
        { ledgerAccountCode: "2001", accountId: toInternal.id, accountNumber: toInternal.accountNumber, debitPaise: 0, creditPaise: input.amountPaise },
      ]
    : [
        { ledgerAccountCode: "2001", accountId: from.id, accountNumber: from.accountNumber, debitPaise: input.amountPaise, creditPaise: 0 },
        { ledgerAccountCode: "1002", debitPaise: 0, creditPaise: input.amountPaise },
      ];

  const journal = postDoubleEntryJournal({
    bankId: input.bankId,
    branchId: from.homeBranchId,
    idempotencyKey: input.idempotencyKey,
    channel: input.rail === "INTERNAL" ? "WEB" : input.rail,
    narration: `${input.rail === "INTERNAL" ? "Transfer" : input.rail.replace("_", " ")} to ${input.toLabel}: ${input.narration}`,
    postedBy: input.actorName,
    lines,
  });

  addAudit(store, {
    bankId: input.bankId,
    branchId: from.homeBranchId,
    actorId: input.customerId,
    actorName: input.actorName,
    action: "TRANSACTION.TRANSFER_POSTED",
    resourceType: "JOURNAL",
    resourceId: journal.reference,
    reason: `${input.rail} ${input.amountPaise} paise`,
  });
  return journal;
}

export function openDeposit(input: {
  bankId: string;
  customerId: string;
  accountId: string;
  type: "FD" | "RD";
  amountPaise: number;
  tenureMonths: number;
  payoutMode: "CUMULATIVE" | "NON_CUMULATIVE";
  autoRenew: boolean;
  nomineeName: string;
  actorName: string;
}): DepositRecord {
  const store = getStore();
  const acc = store.accounts.find((a) => a.id === input.accountId && a.bankId === input.bankId && a.customerId === input.customerId);
  if (!acc || acc.status !== "ACTIVE") throw new Error("Source account not active.");
  const available = acc.ledgerBalancePaise - acc.holdBalancePaise - acc.lienBalancePaise;
  if (input.amountPaise > available) throw new Error("Insufficient balance to fund deposit.");

  const rateBps = input.type === "FD" ? 710 : 685;
  const maturityAmountPaise =
    input.type === "FD"
      ? calculateFdMaturityPaise(input.amountPaise, rateBps, input.tenureMonths, input.payoutMode).maturityAmountPaise
      : calculateRdMaturityPaise(input.amountPaise, rateBps, input.tenureMonths).maturityAmountPaise;

  postDoubleEntryJournal({
    bankId: input.bankId,
    branchId: acc.homeBranchId,
    idempotencyKey: `dep-${randomUUID()}`,
    channel: "WEB",
    narration: `${input.type} booking from ${acc.accountNumber}`,
    postedBy: input.actorName,
    lines: [
      { ledgerAccountCode: "2001", accountId: acc.id, accountNumber: acc.accountNumber, debitPaise: input.amountPaise, creditPaise: 0 },
      { ledgerAccountCode: "2002", debitPaise: 0, creditPaise: input.amountPaise },
    ],
  });

  const deposit: DepositRecord = {
    id: `dep-${randomUUID().slice(0, 8)}`,
    bankId: input.bankId,
    customerId: input.customerId,
    accountId: acc.id,
    type: input.type,
    certificateNo: `${input.type}-BSB-${new Date().getFullYear()}-${Math.floor(10000 + Math.random() * 89999)}`,
    principalOrInstallmentPaise: input.amountPaise,
    tenureMonths: input.tenureMonths,
    interestRateBps: rateBps,
    payoutMode: input.payoutMode,
    autoRenew: input.autoRenew,
    maturityDate: new Date(Date.now() + input.tenureMonths * 30.4 * 86_400_000).toISOString().slice(0, 10),
    maturityAmountPaise,
    nomineeName: input.nomineeName.trim() || "Registered Nominee",
    missedInstallments: 0,
    status: "ACTIVE",
    createdAt: new Date().toISOString(),
  };
  store.deposits.unshift(deposit);
  return deposit;
}

export function applyLoan(input: {
  bankId: string;
  customerId: string;
  linkedAccountId: string;
  productName: string;
  principalPaise: number;
  tenureMonths: number;
  interestRateBps: number;
  collateral: string;
  guarantor: string;
  actorId: string;
  actorName: string;
}): LoanRecord {
  const store = getStore();
  const emi = calculateLoanEmiPaise(input.principalPaise, input.interestRateBps, input.tenureMonths);
  const loan: LoanRecord = {
    id: `ln-${randomUUID().slice(0, 8)}`,
    bankId: input.bankId,
    customerId: input.customerId,
    linkedAccountId: input.linkedAccountId,
    loanNo: `LN-${Math.floor(10000 + Math.random() * 89999)}`,
    productName: input.productName,
    principalPaise: input.principalPaise,
    outstandingPaise: input.principalPaise,
    interestRateBps: input.interestRateBps,
    tenureMonths: input.tenureMonths,
    emiPaise: emi.emiPaise,
    processingFeePaise: Math.round(input.principalPaise * 0.005),
    collateral: input.collateral.trim() || "Subject to credit verification",
    guarantor: input.guarantor.trim() || "None specified",
    overdueInstallments: 0,
    npaClass: "STANDARD",
    status: "APPLIED",
    nextDueDate: new Date(Date.now() + 30 * 86_400_000).toISOString().slice(0, 10),
    createdAt: new Date().toISOString(),
  };
  store.loans.unshift(loan);

  store.approvals.unshift({
    id: `apr-${randomUUID().slice(0, 8)}`,
    bankId: input.bankId,
    branchId: null,
    actionType: "LOAN_APPROVAL",
    title: `Loan Application — ${loan.productName}`,
    summary: `${loan.loanNo}: Human credit officer review required (AI never auto-approves loans).`,
    amountPaise: loan.principalPaise,
    entityType: "LOAN",
    entityId: loan.id,
    makerUserId: input.actorId,
    makerName: input.actorName,
    status: "PENDING",
    checkerUserId: null,
    checkerName: null,
    comment: null,
    slaHours: 48,
    createdAt: new Date().toISOString(),
    decidedAt: null,
  });
  return loan;
}

export function updateAccountControl(input: {
  bankId: string;
  accountId: string;
  freezeMode?: AccountFreezeMode;
  lienDeltaPaise?: number;
  status?: BankAccount["status"];
  actorId: string;
  actorName: string;
  reason: string;
}): BankAccount {
  const store = getStore();
  const acc = store.accounts.find((a) => a.id === input.accountId && a.bankId === input.bankId);
  if (!acc) throw new Error("Account not found.");
  if (input.freezeMode) acc.freezeMode = input.freezeMode;
  if (typeof input.lienDeltaPaise === "number") {
    acc.lienBalancePaise = Math.max(0, acc.lienBalancePaise + input.lienDeltaPaise);
  }
  if (input.status) acc.status = input.status;
  addAudit(store, {
    bankId: input.bankId,
    branchId: acc.homeBranchId,
    actorId: input.actorId,
    actorName: input.actorName,
    action: "ACCOUNT.CONTROL_UPDATED",
    resourceType: "ACCOUNT",
    resourceId: acc.accountNumber,
    reason: input.reason,
  });
  return acc;
}

export function addOrUpdateProduct(input: {
  bankId: string;
  code: string;
  name: string;
  category: BankingProduct["category"];
  productTypeCode: string;
  interestRateBps: number;
  minBalancePaise: number;
  feePaise: number;
  status: BankingProduct["status"];
  actorId: string;
  actorName: string;
}): BankingProduct {
  const store = getStore();
  const existing = store.products.find((p) => p.bankId === input.bankId && p.code === input.code.toUpperCase());
  if (existing) {
    existing.name = input.name.trim();
    existing.interestRateBps = input.interestRateBps;
    existing.minBalancePaise = input.minBalancePaise;
    existing.feePaise = input.feePaise;
    existing.status = input.status;
    existing.version += 1;
    existing.updatedAt = new Date().toISOString();
    addAudit(store, {
      bankId: input.bankId,
      actorId: input.actorId,
      actorName: input.actorName,
      action: "PRODUCT.VERSION_UPDATED",
      resourceType: "PRODUCT",
      resourceId: existing.code,
      reason: `Updated to v${existing.version}`,
    });
    return existing;
  }
  const prod: BankingProduct = {
    id: `${input.bankId}-prod-${randomUUID().slice(0, 6)}`,
    bankId: input.bankId,
    code: input.code.trim().toUpperCase(),
    productTypeCode: input.productTypeCode.padStart(2, "0"),
    name: input.name.trim(),
    category: input.category,
    eligibility: "KYC verified customer",
    minBalancePaise: input.minBalancePaise,
    maxBalancePaise: 50000000000,
    interestRateBps: input.interestRateBps,
    calcMethod: input.category === "LENDING" ? "REDUCING_BALANCE" : "DAILY_BALANCE",
    interestFrequency: input.category === "LENDING" ? "MONTHLY" : "QUARTERLY",
    feePaise: input.feePaise,
    tenureMonthsMin: 0,
    tenureMonthsMax: 120,
    dailyTxLimitPaise: 50000000,
    requiredDocs: ["PAN", "Aadhaar"],
    approvalRequired: true,
    status: input.status,
    version: 1,
    updatedAt: new Date().toISOString(),
  };
  store.products.unshift(prod);
  addAudit(store, {
    bankId: input.bankId,
    actorId: input.actorId,
    actorName: input.actorName,
    action: "PRODUCT.CREATED",
    resourceType: "PRODUCT",
    resourceId: prod.code,
    reason: prod.name,
  });
  return prod;
}

export function createEmployee(input: {
  bankId: string;
  employeeNo: string;
  fullName: string;
  email: string;
  mobile: string;
  department: string;
  designation: string;
  roleCode: string;
  branchId: string;
  password?: string;
  actorId: string;
  actorName: string;
}): EmployeeRecord {
  const store = getStore();
  if (store.employees.some((e) => e.bankId === input.bankId && e.employeeNo === input.employeeNo.toUpperCase())) {
    throw new Error("Employee ID already exists within this bank.");
  }
  const emp: EmployeeRecord = {
    id: `emp-${randomUUID().slice(0, 8)}`,
    bankId: input.bankId,
    employeeNo: input.employeeNo.trim().toUpperCase(),
    fullName: input.fullName.trim(),
    username: input.email.split("@")[0].replace(/[^a-z0-9_]/gi, ""),
    email: input.email.trim().toLowerCase(),
    mobile: input.mobile.trim(),
    department: input.department,
    designation: input.designation,
    roleCode: input.roleCode,
    branchId: input.branchId,
    signatureSerialNo: `SIG-${Math.floor(10000 + Math.random() * 89999)}`,
    joiningDate: new Date().toISOString().slice(0, 10),
    status: input.password ? "ACTIVE" : "INVITED",
    approvalLimitPaise: input.roleCode === "BranchManager" ? 100000000 : 0,
    createdBy: input.actorName,
    approvedBy: input.password ? input.actorName : null,
    transferHistory: [],
    promotionHistory: [],
  };
  store.employees.unshift(emp);

  // Create real login credentials when an initial password is supplied
  if (input.password && input.password.length >= 8) {
    const portal: Portal =
      input.roleCode === "BankAdministrator"
        ? "BANK_ADMIN"
        : input.roleCode.startsWith("HO")
          ? "HEAD_OFFICE"
          : "BRANCH";
    const norm = normalizeIdentifier(input.email || input.mobile);
    store.users.unshift({
      id: `usr-${randomUUID().slice(0, 10)}`,
      bankId: input.bankId,
      email: norm.email,
      mobile: norm.mobile ?? normalizeIdentifier(input.mobile).mobile,
      passwordHash: hashSecret(input.password),
      displayName: emp.fullName,
      portal,
      roleCodes: [emp.roleCode],
      branchId: emp.branchId,
      customerId: null,
      employeeId: emp.id,
      onboardingComplete: true,
    });
  }

  addAudit(store, {
    bankId: input.bankId,
    branchId: input.branchId,
    actorId: input.actorId,
    actorName: input.actorName,
    action: "EMPLOYEE.INVITED",
    resourceType: "EMPLOYEE",
    resourceId: emp.employeeNo,
    reason: `${emp.designation} (${emp.roleCode})`,
  });
  return emp;
}

export function transferEmployee(input: {
  bankId: string;
  employeeId: string;
  toBranchId: string;
  reason: string;
  actorId: string;
  actorName: string;
}): EmployeeRecord {
  const store = getStore();
  const emp = store.employees.find((e) => e.id === input.employeeId && e.bankId === input.bankId);
  if (!emp) throw new Error("Employee not found.");
  const toBranch = store.branches.find((b) => b.id === input.toBranchId && b.bankId === input.bankId);
  if (!toBranch) throw new Error("Target branch not found.");
  if (emp.branchId === toBranch.id) throw new Error("Employee is already assigned to this branch.");

  const oldBranchId = emp.branchId;
  emp.transferHistory.unshift({
    id: `tr-${randomUUID().slice(0, 6)}`,
    fromBranchId: oldBranchId,
    toBranchId: toBranch.id,
    reason: input.reason.trim(),
    status: "ACCEPTED",
    effectiveDate: new Date().toISOString().slice(0, 10),
    requestedBy: input.actorName,
    approvedBy: input.actorName,
  });
  // Revoke previous branch scope immediately upon transfer!
  emp.branchId = toBranch.id;
  addAudit(store, {
    bankId: input.bankId,
    branchId: toBranch.id,
    actorId: input.actorId,
    actorName: input.actorName,
    action: "EMPLOYEE.TRANSFERRED",
    resourceType: "EMPLOYEE",
    resourceId: emp.employeeNo,
    reason: `Transferred from ${oldBranchId} to ${toBranch.ifsc}; previous branch access revoked.`,
  });
  return emp;
}

export function addCardOrRequest(input: {
  bankId: string;
  customerId: string;
  accountId: string;
  type: CardRecord["type"];
  holderName: string;
  network: CardRecord["network"];
}): CardRecord {
  const store = getStore();
  const last4 = String(Math.floor(1000 + Math.random() * 8999));
  const card: CardRecord = {
    id: `crd-${randomUUID().slice(0, 8)}`,
    bankId: input.bankId,
    customerId: input.customerId,
    accountId: input.accountId,
    type: input.type,
    maskedNumber: `6074 •••• •••• ${last4}`,
    holderName: input.holderName.toUpperCase(),
    expiry: "12/30",
    network: input.network,
    status: "REQUESTED",
    onlineEnabled: true,
    internationalEnabled: false,
    dailyLimitPaise: 10000000,
    greenPinRequestedAt: null,
  };
  store.cards.unshift(card);
  return card;
}

export function requestChequeBook(input: {
  bankId: string;
  customerId: string;
  accountId: string;
  branchId: string;
}): ChequeBookRecord {
  const store = getStore();
  const last = store.chequeBooks
    .filter((c) => c.bankId === input.bankId)
    .reduce((max, c) => Math.max(max, c.endSerial), 100500);
  const cb: ChequeBookRecord = {
    id: `chq-${randomUUID().slice(0, 8)}`,
    bankId: input.bankId,
    customerId: input.customerId,
    accountId: input.accountId,
    branchId: input.branchId,
    startSerial: last + 1,
    endSerial: last + 25,
    leavesUsed: 0,
    stoppedSerials: [],
    status: "REQUESTED",
    requestedAt: new Date().toISOString(),
  };
  store.chequeBooks.unshift(cb);
  return cb;
}

export function requestDemandDraft(input: {
  bankId: string;
  customerId: string;
  accountId: string;
  draftType: "DEMAND_DRAFT" | "PAY_ORDER";
  beneficiaryName: string;
  amountPaise: number;
  payableLocation: string;
  issuingBranchId: string;
}): DemandDraftRecord {
  const store = getStore();
  const chargesPaise = 10000;
  const taxPaise = Math.round(chargesPaise * 0.18);
  const dd: DemandDraftRecord = {
    id: `dd-${randomUUID().slice(0, 8)}`,
    bankId: input.bankId,
    customerId: input.customerId,
    accountId: input.accountId,
    draftType: input.draftType,
    draftNo: `${input.draftType === "DEMAND_DRAFT" ? "DD" : "PO"}-${Math.floor(10000 + Math.random() * 89999)}`,
    beneficiaryName: input.beneficiaryName.trim(),
    amountPaise: input.amountPaise,
    chargesPaise,
    taxPaise,
    issuingBranchId: input.issuingBranchId,
    payableLocation: input.payableLocation.trim(),
    status: "REQUESTED",
    createdAt: new Date().toISOString(),
  };
  store.demandDrafts.unshift(dd);
  return dd;
}

export function addBeneficiary(input: {
  bankId: string;
  customerId: string;
  name: string;
  accountNumber: string;
  ifsc: string;
  bankName: string;
  dailyLimitPaise: number;
}): BeneficiaryRecord {
  const store = getStore();
  const ifsc = input.ifsc.trim().toUpperCase();
  if (!isValidIfsc(ifsc)) throw new Error("Invalid IFSC code.");
  const isInternal = store.branches.some((b) => b.bankId === input.bankId && b.ifsc === ifsc);
  const ben: BeneficiaryRecord = {
    id: `ben-${randomUUID().slice(0, 8)}`,
    bankId: input.bankId,
    customerId: input.customerId,
    name: input.name.trim(),
    accountNumber: input.accountNumber.trim(),
    ifsc,
    bankName: input.bankName.trim(),
    category: isInternal ? "INTERNAL" : "EXTERNAL",
    verified: true,
    dailyLimitPaise: input.dailyLimitPaise,
    coolingOffEndsAt: new Date(Date.now() + 30 * 60_000).toISOString(),
    createdAt: new Date().toISOString(),
  };
  store.beneficiaries.unshift(ben);
  return ben;
}

export function createDispute(input: {
  bankId: string;
  customerId: string | null;
  branchId: string | null;
  category: DisputeRecord["category"];
  subject: string;
  description: string;
}): DisputeRecord {
  const store = getStore();
  const dispute: DisputeRecord = {
    id: `dsp-${randomUUID().slice(0, 8)}`,
    bankId: input.bankId,
    customerId: input.customerId,
    branchId: input.branchId,
    caseRef: `CMP-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 8999)}`,
    category: input.category,
    subject: input.subject.trim(),
    description: input.description.trim(),
    status: "OPEN",
    slaDueDate: new Date(Date.now() + 5 * 86_400_000).toISOString().slice(0, 10),
    resolutionNote: null,
    createdAt: new Date().toISOString(),
  };
  store.disputes.unshift(dispute);
  return dispute;
}
