import type { Portal } from "@/lib/rbac/permissions";

export type BankStatus = "PROVISIONING" | "ACTIVE" | "SUSPENDED" | "OFFBOARDING" | "ARCHIVED";
export type InfraMode = "SHARED_RLS" | "DEDICATED_POSTGRES";

export interface AccountNumberFormat {
  version: number;
  branchPrefixDigits: number;
  productCodeDigits: number;
  internalPrefix: string;
  sequenceDigits: number;
  updatedAt: string;
  updatedBy: string;
}

export interface BankTenant {
  id: string;
  code: string;
  legalName: string;
  displayName: string;
  ifscPrefix: string;
  currency: string;
  timezone: string;
  brandColor: string;
  logoText: string;
  contactPhone?: string;
  contactEmail?: string;
  hqAddress?: string;
  city?: string;
  state?: string;
  pinCode?: string;
  secretCodeHash?: string;
  status: BankStatus;
  infraMode: InfraMode;
  numberingFormat: AccountNumberFormat;
  createdAt: string;
}

export interface BankAdminRecord {
  id: string;
  bankId: string;
  fullName: string;
  username: string;
  email: string;
  mobile: string;
  designation: string;
  roleCode: string;
  mfaEnabled: boolean;
  inviteTokenPreview: string;
  status: "INVITED" | "ACTIVE" | "SUSPENDED";
  createdAt: string;
}

export interface BranchRecord {
  id: string;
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
  status: "ACTIVE" | "INACTIVE";
  dayStatus: "OPEN" | "CLOSED";
  dayOpenedAt: string | null;
  vaultBalancePaise: number;
}

export interface EmployeeTransferHistory {
  id: string;
  fromBranchId: string;
  toBranchId: string;
  reason: string;
  status: "PENDING" | "ACCEPTED" | "REJECTED";
  effectiveDate: string;
  requestedBy: string;
  approvedBy: string | null;
}

export interface EmployeeRecord {
  id: string;
  bankId: string;
  employeeNo: string;
  fullName: string;
  username: string;
  email: string;
  mobile: string;
  department: string;
  designation: string;
  roleCode: string;
  branchId: string;
  signatureSerialNo: string;
  joiningDate: string;
  status: "INVITED" | "ACTIVE" | "SUSPENDED" | "TERMINATED";
  approvalLimitPaise: number;
  createdBy: string;
  approvedBy: string | null;
  transferHistory: EmployeeTransferHistory[];
  promotionHistory: Array<{
    fromDesignation: string;
    toDesignation: string;
    effectiveDate: string;
    approvedBy: string;
  }>;
}

export type CustomerType =
  | "INDIVIDUAL"
  | "JOINT"
  | "BUSINESS"
  | "CORPORATE"
  | "PARTNERSHIP"
  | "TRUST"
  | "MINOR"
  | "NRI";

export interface CustomerRecord {
  id: string;
  bankId: string;
  customerNo: string;
  userId: string;
  fullName: string;
  customerType: CustomerType;
  dob: string;
  gender: string;
  mobile: string;
  email: string;
  address: string;
  permanentAddress: string;
  occupation: string;
  annualIncomePaise: number;
  panMasked: string;
  kycStatus: "PENDING" | "VERIFIED" | "REJECTED";
  riskClass: "LOW" | "MEDIUM" | "HIGH";
  signatureSerialNo: string;
  photoRef: string;
  nomineeName: string;
  nomineeRelation: string;
  homeBranchId: string;
  status: "KYC_PENDING" | "ACTIVE" | "DORMANT" | "DECEASED" | "CLOSED";
  isSynthetic: boolean;
  createdAt: string;
  createdBy: string;
  approvedBy: string | null;
}

export type ProductCategory = "DEPOSIT" | "LENDING" | "CARD" | "OTHER";

export interface BankingProduct {
  id: string;
  bankId: string;
  code: string;
  productTypeCode: string;
  name: string;
  category: ProductCategory;
  eligibility: string;
  minBalancePaise: number;
  maxBalancePaise: number;
  interestRateBps: number;
  calcMethod: "DAILY_BALANCE" | "QUARTERLY_COMPOUND" | "REDUCING_BALANCE" | "FIXED_FEE";
  interestFrequency: "MONTHLY" | "QUARTERLY" | "MATURITY" | "ANNUAL" | "NONE";
  feePaise: number;
  tenureMonthsMin: number;
  tenureMonthsMax: number;
  dailyTxLimitPaise: number;
  requiredDocs: string[];
  approvalRequired: boolean;
  status: "ACTIVE" | "DRAFT" | "RETIRED";
  version: number;
  updatedAt: string;
}

export type AccountFreezeMode = "NONE" | "DEBIT_FREEZE" | "CREDIT_FREEZE" | "FULL_FREEZE";

export interface BankAccount {
  id: string;
  bankId: string;
  customerId: string;
  homeBranchId: string;
  openingBranchId: string;
  servicingBranchId: string;
  productId: string;
  productCode: string;
  productName: string;
  accountNumber: string;
  ifsc: string;
  currency: string;
  ledgerBalancePaise: number;
  holdBalancePaise: number;
  lienBalancePaise: number;
  status: "PENDING_APPROVAL" | "ACTIVE" | "DORMANT" | "INOPERATIVE" | "CLOSED";
  freezeMode: AccountFreezeMode;
  deceasedClaimStatus: "NONE" | "CLAIM_OPEN" | "SETTLED";
  openedAt: string;
}

export interface LedgerAccount {
  id: string;
  bankId: string;
  code: string;
  name: string;
  type: "ASSET" | "LIABILITY" | "INCOME" | "EXPENSE" | "EQUITY";
  balancePaise: number;
}

export interface JournalLine {
  id: string;
  ledgerAccountCode: string;
  ledgerAccountName: string;
  accountNumber?: string;
  debitPaise: number;
  creditPaise: number;
}

export interface JournalEntry {
  id: string;
  bankId: string;
  branchId: string;
  reference: string;
  idempotencyKey: string;
  channel: "BRANCH" | "WEB" | "UPI_SANDBOX" | "NEFT_SANDBOX" | "RTGS_SANDBOX" | "IMPS_SANDBOX" | "SYSTEM";
  narration: string;
  postedAt: string;
  postedBy: string;
  status: "POSTED" | "REVERSED";
  reversalOfId: string | null;
  lines: JournalLine[];
}

export interface DepositRecord {
  id: string;
  bankId: string;
  customerId: string;
  accountId: string;
  type: "FD" | "RD";
  certificateNo: string;
  principalOrInstallmentPaise: number;
  tenureMonths: number;
  interestRateBps: number;
  payoutMode: "CUMULATIVE" | "NON_CUMULATIVE";
  autoRenew: boolean;
  maturityDate: string;
  maturityAmountPaise: number;
  nomineeName: string;
  missedInstallments: number;
  status: "ACTIVE" | "PREMATURE_CLOSED" | "MATURED";
  createdAt: string;
}

export interface LoanRecord {
  id: string;
  bankId: string;
  customerId: string;
  linkedAccountId: string;
  loanNo: string;
  productName: string;
  principalPaise: number;
  outstandingPaise: number;
  interestRateBps: number;
  tenureMonths: number;
  emiPaise: number;
  processingFeePaise: number;
  collateral: string;
  guarantor: string;
  overdueInstallments: number;
  npaClass: "STANDARD" | "SMA-0" | "SMA-1" | "SUB_STANDARD";
  status: "APPLIED" | "VERIFIED" | "APPROVED" | "DISBURSED" | "REJECTED" | "CLOSED";
  nextDueDate: string;
  createdAt: string;
}

export interface CardRecord {
  id: string;
  bankId: string;
  customerId: string;
  accountId: string;
  type: "ATM" | "DEBIT" | "CREDIT" | "VIRTUAL" | "PREPAID";
  maskedNumber: string;
  holderName: string;
  expiry: string;
  network: "RuPay" | "Visa" | "Mastercard";
  status: "REQUESTED" | "ACTIVE" | "LOCKED" | "BLOCKED" | "REPLACED";
  onlineEnabled: boolean;
  internationalEnabled: boolean;
  dailyLimitPaise: number;
  greenPinRequestedAt: string | null;
}

export interface ChequeBookRecord {
  id: string;
  bankId: string;
  customerId: string;
  accountId: string;
  branchId: string;
  startSerial: number;
  endSerial: number;
  leavesUsed: number;
  stoppedSerials: Array<{ serial: number; reason: string; at: string }>;
  status: "REQUESTED" | "APPROVED" | "ISSUED" | "DISPATCHED" | "DELIVERED";
  requestedAt: string;
}

export interface DemandDraftRecord {
  id: string;
  bankId: string;
  customerId: string;
  accountId: string;
  draftType: "DEMAND_DRAFT" | "PAY_ORDER";
  draftNo: string;
  beneficiaryName: string;
  amountPaise: number;
  chargesPaise: number;
  taxPaise: number;
  issuingBranchId: string;
  payableLocation: string;
  status: "REQUESTED" | "APPROVED" | "ISSUED" | "CANCELLED";
  createdAt: string;
}

export interface BeneficiaryRecord {
  id: string;
  bankId: string;
  customerId: string;
  name: string;
  accountNumber: string;
  ifsc: string;
  bankName: string;
  category: "INTERNAL" | "EXTERNAL";
  verified: boolean;
  dailyLimitPaise: number;
  coolingOffEndsAt: string;
  createdAt: string;
}

export interface UpiProfileRecord {
  id: string;
  bankId: string;
  customerId: string;
  upiId: string;
  linkedAccountId: string;
  enabled: boolean;
  dailyLimitPaise: number;
}

export interface FastagRecord {
  id: string;
  bankId: string;
  customerId: string;
  linkedAccountId: string;
  tagId: string;
  vehicleNumber: string;
  vehicleClass: string;
  balancePaise: number;
  autoRecharge: boolean;
  status: "ACTIVE" | "BLOCKED" | "REPLACEMENT_REQUESTED";
  transactions: Array<{ id: string; tollPlaza: string; amountPaise: number; at: string }>;
}

export interface StandingInstructionRecord {
  id: string;
  bankId: string;
  customerId: string;
  fromAccountId: string;
  toLabel: string;
  amountPaise: number;
  frequency: "WEEKLY" | "MONTHLY" | "QUARTERLY";
  nextRunDate: string;
  status: "ACTIVE" | "PAUSED";
}

export interface CorporateBatchRecord {
  id: string;
  bankId: string;
  customerId: string;
  batchNo: string;
  purpose: "BULK_SALARY" | "VENDOR_PAYMENT";
  totalItems: number;
  totalAmountPaise: number;
  approvalsReceived: number;
  approvalsRequired: number;
  status: "PENDING_APPROVAL" | "APPROVED" | "PROCESSED_SANDBOX";
  createdAt: string;
}

export interface ApprovalWorkflowRule {
  id: string;
  bankId: string;
  actionType: string;
  levelsRequired: number;
  minAmountPaise: number;
  slaHours: number;
  checkerRole: string;
  enabled: boolean;
}

export interface ApprovalRequestRecord {
  id: string;
  bankId: string;
  branchId: string | null;
  actionType: string;
  title: string;
  summary: string;
  amountPaise: number | null;
  entityType: string;
  entityId: string;
  makerUserId: string;
  makerName: string;
  status: "PENDING" | "APPROVED" | "REJECTED";
  checkerUserId: string | null;
  checkerName: string | null;
  comment: string | null;
  slaHours: number;
  createdAt: string;
  decidedAt: string | null;
}

export interface CashTillRecord {
  id: string;
  bankId: string;
  branchId: string;
  tellerName: string;
  openingBalancePaise: number;
  receiptsPaise: number;
  paymentsPaise: number;
  closingBalancePaise: number;
  denominations: Record<string, number>;
  shortageExcessPaise: number;
  status: "OPEN" | "RECONCILED";
  updatedAt: string;
}

export interface DisputeRecord {
  id: string;
  bankId: string;
  customerId: string | null;
  branchId: string | null;
  caseRef: string;
  category:
    | "COMPLAINT"
    | "UNAUTHORIZED_TX"
    | "FAILED_PAYMENT"
    | "ATM_CASH_ISSUE"
    | "CARD_DISPUTE"
    | "UPI_DISPUTE"
    | "FASTAG_ISSUE";
  subject: string;
  description: string;
  status: "OPEN" | "INVESTIGATING" | "ESCALATED" | "RESOLVED";
  slaDueDate: string;
  resolutionNote: string | null;
  createdAt: string;
}

export interface NotificationRecord {
  id: string;
  bankId: string | null;
  userId: string;
  channel: "IN_APP" | "EMAIL_SANDBOX" | "SMS_SANDBOX";
  title: string;
  body: string;
  read: boolean;
  createdAt: string;
}

export interface CircularRecord {
  id: string;
  bankId: string;
  code: string;
  title: string;
  category: "COMPLIANCE" | "OPERATIONS" | "IT_SECURITY" | "TREASURY";
  publishedAt: string;
}

export interface FraudAlertRecord {
  id: string;
  bankId: string;
  severity: "LOW" | "MEDIUM" | "HIGH";
  rule: string;
  summary: string;
  status: "OPEN" | "REVIEWED" | "DISMISSED";
  detectedAt: string;
}

export interface AuditRecord {
  id: string;
  bankId: string | null;
  branchId: string | null;
  actorId: string;
  actorName: string;
  action: string;
  resourceType: string;
  resourceId: string;
  outcome: "SUCCESS" | "DENIED" | "FAILED";
  reason: string;
  requestId: string;
  timestamp: string;
}

export interface SandboxUser {
  id: string;
  bankId: string | null;
  email: string | null;
  mobile: string | null;
  passwordHash: string;
  displayName: string;
  portal: Portal;
  roleCodes: string[];
  branchId: string | null;
  customerId: string | null;
  employeeId: string | null;
  onboardingComplete?: boolean;
}

export interface SandboxSessionMeta {
  sessionId: string;
  userId: string;
  portal: Portal;
  bankId: string | null;
  deviceLabel: string;
  issuedAt: string;
  lastSeenAt: string;
  revoked: boolean;
}

export interface BankAppStoreState {
  banks: BankTenant[];
  bankAdmins: BankAdminRecord[];
  branches: BranchRecord[];
  employees: EmployeeRecord[];
  customers: CustomerRecord[];
  products: BankingProduct[];
  accountSequences: Record<string, number>;
  accounts: BankAccount[];
  ledgerAccounts: LedgerAccount[];
  journals: JournalEntry[];
  deposits: DepositRecord[];
  loans: LoanRecord[];
  cards: CardRecord[];
  chequeBooks: ChequeBookRecord[];
  demandDrafts: DemandDraftRecord[];
  beneficiaries: BeneficiaryRecord[];
  upiProfiles: UpiProfileRecord[];
  fastags: FastagRecord[];
  standingInstructions: StandingInstructionRecord[];
  corporateBatches: CorporateBatchRecord[];
  workflowRules: ApprovalWorkflowRule[];
  approvals: ApprovalRequestRecord[];
  cashTills: CashTillRecord[];
  disputes: DisputeRecord[];
  notifications: NotificationRecord[];
  circulars: CircularRecord[];
  fraudAlerts: FraudAlertRecord[];
  auditLogs: AuditRecord[];
  users: SandboxUser[];
  sessions: SandboxSessionMeta[];
}
