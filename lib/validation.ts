import { z } from "zod";
import { IFSC_REGEX } from "@/lib/bank-engine/math";
import { createPasswordSchema } from "@/lib/auth/password-policy";

export const portalSchema = z.enum(["PLATFORM", "BANK_ADMIN", "HEAD_OFFICE", "BRANCH", "CUSTOMER"]);

const emailOrMobileSchema = z
  .string()
  .trim()
  .min(5, "Enter a valid email address or mobile number")
  .max(254)
  .refine((val) => {
    if (val.includes("@")) return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val);
    const digits = val.replace(/\D/g, "");
    return digits.length >= 10 && digits.length <= 15;
  }, "Enter a valid email address or 10–15 digit mobile number");

export const loginSchema = z
  .object({
    email: z.string().trim().toLowerCase().email().max(254).optional(),
    identifier: emailOrMobileSchema.optional(),
    accountNumber: z.string().trim().min(4).max(40).optional(),
    password: z.string().min(8).max(200),
    portal: portalSchema,
    tenantCode: z.preprocess(
      (val) => (typeof val === "string" && val.trim() === "" ? undefined : val),
      z.string().trim().toUpperCase().regex(/^[A-Z0-9]{2,16}$/).optional(),
    ),
    branchId: z.string().trim().max(120).optional(),
    bankSecretCode: z.string().trim().max(100).optional(),
  })
  .refine(
    (data) =>
      data.portal === "CUSTOMER"
        ? Boolean(data.accountNumber || data.email || data.identifier)
        : Boolean(data.email || data.identifier),
    {
      message: "Account number (or email/mobile) is required.",
      path: ["accountNumber"],
    },
  );

export const tenantCreateSchema = z.object({
  tenantCode: z.string().trim().toUpperCase().regex(/^[A-Z0-9]{2,16}$/),
  legalName: z.string().trim().min(2).max(200),
  displayName: z.string().trim().min(2).max(120),
  defaultCurrency: z.string().trim().length(3).default("INR"),
  timezone: z.string().trim().min(3).max(64).default("Asia/Kolkata"),
});

export const signupSchema = z
  .object({
    displayName: z.string().trim().min(2).max(120),
    identifier: emailOrMobileSchema.optional(),
    email: z.string().trim().toLowerCase().email().max(254).optional(),
    password: createPasswordSchema,
  })
  .refine((data) => Boolean(data.identifier || data.email), {
    message: "Please provide a valid email address or mobile number.",
    path: ["identifier"],
  });

export const bankSetupSchema = z.object({
  bankName: z.string().trim().min(2).max(140),
  legalName: z.string().trim().max(200).optional(),
  bankCode: z.string().trim().toUpperCase().regex(/^[A-Z0-9]{3,12}$/, "Bank code must be 3–12 letters or digits"),
  bankSecretCode: z.string().trim().min(4, "Bank secret code must be at least 4 characters").max(100),
  contactPhone: z.string().trim().min(7).max(24),
  contactEmail: z.string().trim().email().max(254).optional().or(z.literal("")),
  address: z.string().trim().min(4).max(300),
  city: z.string().trim().min(2).max(80),
  state: z.string().trim().min(2).max(80),
  pinCode: z.string().trim().min(4).max(12),
  brandColor: z.string().trim().regex(/^#[0-9a-fA-F]{6}$/).optional(),
  logoText: z.string().trim().max(4).optional(),
  firstBranch: z.object({
    name: z.string().trim().min(2).max(140),
    branchCode: z.string().trim().min(2).max(12),
    ifsc: z.string().trim().toUpperCase().regex(IFSC_REGEX, "IFSC must be 11 characters: 4 letters, '0', then 6 letters/digits"),
    micr: z.string().trim().max(12).optional(),
    address: z.string().trim().min(4).max(300),
    city: z.string().trim().min(2).max(80),
    district: z.string().trim().max(80).optional(),
    state: z.string().trim().min(2).max(80),
    pinCode: z.string().trim().min(4).max(12),
    contactPhone: z.string().trim().max(24).optional(),
    managerName: z.string().trim().max(120).optional(),
  }),
  accountTypes: z
    .array(
      z.object({
        code: z.string().trim().min(2).max(16),
        productTypeCode: z.string().trim().min(1).max(4),
        name: z.string().trim().min(2).max(100),
        category: z.enum(["DEPOSIT", "LENDING", "CARD", "OTHER"]),
        interestRatePercent: z.coerce.number().min(0).max(50),
        minBalanceRupees: z.coerce.number().min(0).max(100000000),
      }),
    )
    .min(1, "Add at least one account type"),
  numberingFormat: z
    .object({
      branchPrefixDigits: z.coerce.number().int().min(2).max(5),
      productCodeDigits: z.coerce.number().int().min(2).max(4),
      internalPrefix: z.string().trim().max(4),
      sequenceDigits: z.coerce.number().int().min(4).max(10),
    })
    .optional(),
});

export const tenantStatusSchema = z.enum(["PROVISIONING", "ACTIVE", "SUSPENDED", "OFFBOARDING", "ARCHIVED"]);

export const queryListSchema = z.object({
  q: z.string().trim().max(120).optional(),
  limit: z.coerce.number().int().min(1).max(250).default(25),
  cursor: z.string().trim().max(200).optional(),
  ifsc: z.string().trim().max(11).optional(),
  accountNo: z.string().trim().max(20).optional(),
});

export const uuidSchema = z.string().uuid();

const isoDateSchema = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD")
  .refine((value) => !Number.isNaN(Date.parse(`${value}T00:00:00Z`)), "Invalid calendar date");

export const BRANCH_STATUSES = ["DRAFT", "ACTIVE", "SUSPENDED", "CLOSED"] as const;
export const branchStatusSchema = z.enum(BRANCH_STATUSES);

export const branchCreateSchema = z.object({
  name: z.string().trim().min(2).max(140),
  branchCode: z.string().trim().toUpperCase().regex(/^[A-Z0-9]{2,12}$/, "Branch code must be 2–12 letters or digits"),
  ifsc: z.string().trim().toUpperCase().regex(IFSC_REGEX, "IFSC must be 11 characters: 4 letters, '0', then 6 letters/digits"),
  address: z.string().trim().min(4).max(300).optional().or(z.literal("")),
  city: z.string().trim().min(2).max(80),
  state: z.string().trim().min(2).max(80).optional().or(z.literal("")),
  pinCode: z.string().trim().min(4).max(12).optional().or(z.literal("")),
  contactPhone: z.string().trim().min(7).max(24).optional().or(z.literal("")),
  contactEmail: z.string().trim().toLowerCase().email().max(254).optional().or(z.literal("")),
  openingDate: isoDateSchema.optional().or(z.literal("")),
  managerName: z.string().trim().min(2).max(120).optional().or(z.literal("")),
  managerUserId: uuidSchema.optional(),
  status: branchStatusSchema.default("ACTIVE"),
});

export const branchUpdateSchema = branchCreateSchema
  .partial()
  .refine((value) => Object.keys(value).length > 0, { message: "At least one field must be updated." });

export const branchManagerSchema = z
  .object({
    managerName: z.string().trim().min(2).max(120).optional().or(z.literal("")),
    managerUserId: uuidSchema.optional(),
  })
  .refine((value) => Boolean(value.managerName || value.managerUserId), {
    message: "Select an employee or enter a manager name.",
    path: ["managerUserId"],
  });

export const employeeCreateSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  email: z.string().trim().toLowerCase().email().max(254),
  mobile: z.string().trim().min(10).max(15).optional().or(z.literal("")),
  employeeNo: z.string().trim().min(2).max(40).optional().or(z.literal("")),
  branchId: uuidSchema.optional().or(z.literal("")),
  department: z.string().trim().min(2).max(120).optional().or(z.literal("")),
  designation: z.string().trim().min(2).max(160).optional().or(z.literal("")),
  roleCode: z.string().trim().min(2).max(64).default("Teller"),
  roleCodes: z.array(z.string().trim().min(2).max(64)).min(1).optional(),
  password: createPasswordSchema,
  signatureSerialNo: z.string().trim().min(2).max(64).optional().or(z.literal("")),
  joiningDate: isoDateSchema.optional().or(z.literal("")),
  status: z.enum(["INVITED", "ACTIVE"]).default("ACTIVE"),
});

export const customerCreateSchema = z.object({
  fullName: z.string().trim().min(2).max(200),
  email: z.string().trim().toLowerCase().email().max(254),
  mobile: z.string().trim().min(10).max(15).optional().or(z.literal("")),
  customerNo: z.string().trim().min(2).max(40).optional(),
  branchId: uuidSchema.optional(),
  customerType: z.enum(["INDIVIDUAL", "BUSINESS", "JOINT", "MINOR"]).default("INDIVIDUAL"),
  password: createPasswordSchema,
  dob: isoDateSchema.optional().or(z.literal("")),
  gender: z.string().trim().max(24).optional().or(z.literal("")),
  nationality: z.string().trim().max(64).optional().or(z.literal("")),
  category: z.string().trim().max(48).optional().or(z.literal("")),
  residentialAddress: z.string().trim().max(400).optional().or(z.literal("")),
  permanentAddress: z.string().trim().max(400).optional().or(z.literal("")),
  city: z.string().trim().max(100).optional().or(z.literal("")),
  district: z.string().trim().max(100).optional().or(z.literal("")),
  state: z.string().trim().max(100).optional().or(z.literal("")),
  pinCode: z.string().trim().max(12).optional().or(z.literal("")),
  occupation: z.string().trim().max(120).optional().or(z.literal("")),
  annualIncomeRupees: z.coerce.number().min(0).max(10_000_000_000).optional(),
  pan: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{5}[0-9]{4}[A-Z]$/, "Enter a valid 10-character PAN (e.g. ABCDE1234F)")
    .optional()
    .or(z.literal("")),
  riskClass: z.enum(["LOW", "MEDIUM", "HIGH"]).optional(),
  nomineeName: z.string().trim().max(160).optional().or(z.literal("")),
  nomineeRelation: z.string().trim().max(64).optional().or(z.literal("")),
  nomineeDob: isoDateSchema.optional().or(z.literal("")),
  nomineeAddress: z.string().trim().max(400).optional().or(z.literal("")),
  signatureSerialNo: z.string().trim().max(64).optional().or(z.literal("")),
  submitKycApproval: z.boolean().optional(),
});

export const MIN_ACCOUNT_OPENING_BALANCE_RUPEES = 500;
export const DEFAULT_CURRENCY_CODE = "INR";

export const accountOpenRequestSchema = z
  .object({
    productId: uuidSchema.optional(),
    productIds: z.array(uuidSchema).min(1).optional(),
    branchId: uuidSchema.optional(),
  nomineeName: z.string().trim().max(160).optional().or(z.literal("")),
  nomineeRelation: z.string().trim().max(64).optional().or(z.literal("")),
  nomineeDob: isoDateSchema.optional().or(z.literal("")),
  nomineeAddress: z.string().trim().max(400).optional().or(z.literal("")),
  openingDepositRupees: z.coerce
    .number()
    .min(
      MIN_ACCOUNT_OPENING_BALANCE_RUPEES,
      `Minimum opening balance is ₹${MIN_ACCOUNT_OPENING_BALANCE_RUPEES} (INR).`,
    )
    .max(100_000_000)
    .default(MIN_ACCOUNT_OPENING_BALANCE_RUPEES),
  currency: z.literal("INR").default(DEFAULT_CURRENCY_CODE),
  notes: z.string().trim().max(400).optional().or(z.literal("")),
  submitForApproval: z.boolean().optional(),
});

export const serviceRequestCategorySchema = z.enum([
  "KYC_UPDATE",
  "ADDRESS_CHANGE",
  "NOMINEE_UPDATE",
  "CHEQUE_BOOK",
  "CARD_REQUEST",
  "STATEMENT_REQUEST",
  "PASSBOOK",
  "ACCOUNT_CLOSURE",
  "GENERAL_INQUIRY",
  "OTHER",
]);

export const serviceRequestCustomerCreateSchema = z.object({
  accountId: uuidSchema.optional().or(z.literal("")),
  category: serviceRequestCategorySchema,
  subject: z.string().trim().min(3).max(200),
  description: z.string().trim().min(5).max(1000),
  priority: z.enum(["LOW", "NORMAL", "HIGH", "URGENT"]).default("NORMAL"),
});

export const serviceRequestCreateSchema = serviceRequestCustomerCreateSchema.extend({
  customerId: uuidSchema,
});

export const serviceRequestActionSchema = z.object({
  requestId: uuidSchema,
  action: z.enum(["FORWARD_TO_VERIFY", "VERIFY", "APPROVE", "REJECT"]),
  note: z.string().trim().max(500).optional(),
});

export const serviceRequestUpdateSchema = z.object({
  requestId: uuidSchema,
  status: z.enum([
    "OPEN",
    "PENDING_VERIFICATION",
    "VERIFIED",
    "IN_PROGRESS",
    "APPROVED",
    "RESOLVED",
    "CLOSED",
    "REJECTED",
  ]),
  resolutionNote: z.string().trim().max(500).optional(),
});

export const employeeStatusSchema = z.enum(["INVITED", "ACTIVE", "SUSPENDED", "TERMINATED"]);

export const employeeUpdateSchema = z
  .object({
    fullName: z.string().trim().min(2).max(120).optional(),
    email: z.string().trim().toLowerCase().email().max(254).optional(),
    mobile: z.string().trim().min(10).max(15).optional().or(z.literal("")),
    roleCode: z.string().trim().min(2).max(64).optional(),
    roleCodes: z.array(z.string().trim().min(2).max(64)).min(1).optional(),
    branchId: uuidSchema.optional(),
    department: z.string().trim().min(2).max(120).optional(),
    designation: z.string().trim().min(2).max(160).optional(),
    signatureSerialNo: z.string().trim().min(2).max(64).optional().or(z.literal("")),
    joiningDate: isoDateSchema.optional(),
    status: employeeStatusSchema.optional(),
  })
  .refine((value) => Object.keys(value).length > 0, { message: "At least one field must be updated." });

export const employeeTransferSchema = z.object({
  toBranchId: uuidSchema,
  reason: z.string().trim().min(3).max(300),
});

export const employeePromotionSchema = z.object({
  toDesignation: z.string().trim().min(2).max(160),
  toRoleCode: z.string().trim().min(2).max(64),
  reason: z.string().trim().max(300).optional(),
});

/** Accepts both UUID rows and sandbox IDs such as emp-... and sbxsess-.... */
export const resourceIdSchema = z.string().trim().min(3).max(120).regex(/^[A-Za-z0-9_-]+$/);
