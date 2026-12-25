export interface AccountSummary {
  id: string;
  accountNumber: string;
  ifsc: string;
  status: string;
  ledgerBalancePaise: number;
  productName: string | null;
}

export interface CustomerRow {
  customer_id: string;
  customer_no: string;
  user_id?: string | null;
  full_name: string;
  customer_type?: string | null;
  status: string;
  kyc_status?: string | null;
  signature_serial_no?: string | null;
  pan_masked?: string | null;
  risk_class?: string | null;
  email?: string | null;
  mobile?: string | null;
  branch?: string | null;
  branch_code?: string | null;
  branch_ifsc?: string | null;
  primary_branch_id?: string | null;
  account_count?: number;
  total_balance_paise?: string | number;
  accounts?: AccountSummary[];
  created_at?: string | null;
}

export interface BranchOption {
  id: string;
  branchCode: string;
  name: string;
  ifsc?: string;
}

export interface AssignedBranchMeta {
  branchId: string;
  branchCode: string;
  name: string;
  ifsc: string;
  city: string | null;
  status: string;
}

export interface ProductOption {
  id: string;
  code: string;
  productTypeCode: string;
  name: string;
  category: string;
  interestRateBps: number;
  minBalancePaise: number;
  maxBalancePaise?: number;
  feePaise?: number;
  dailyTxLimitPaise?: number;
  approvalRequired?: boolean;
}

export interface Customer360Data {
  customer: {
    id: string;
    customerNo: string;
    userId: string | null;
    fullName: string;
    customerType: string;
    status: string;
    kycStatus: string;
    riskClass: string;
    dob: string | null;
    gender: string | null;
    nationality: string | null;
    category: string | null;
    email: string | null;
    mobile: string | null;
    residentialAddress: string | null;
    permanentAddress: string | null;
    city: string | null;
    district: string | null;
    state: string | null;
    pinCode: string | null;
    occupation: string | null;
    annualIncomePaise: number;
    panMasked: string | null;
    signatureSerialNo: string | null;
    photoDocumentId: string | null;
    signatureDocumentId: string | null;
    nomineeName: string | null;
    nomineeRelation: string | null;
    nomineeDob: string | null;
    nomineeAddress: string | null;
    userStatus: string | null;
    branchId: string | null;
    branchName: string | null;
    branchCode: string | null;
    branchIfsc: string | null;
    hasCredentials: boolean;
    kycSubmittedAt: string | null;
    kycVerifiedAt: string | null;
    createdBy: string | null;
    approvedBy: string | null;
    createdAt: string | null;
  };
  accounts: Array<{
    id: string;
    accountNumber: string;
    ifsc: string;
    currency: string;
    ledgerBalancePaise: number;
    holdBalancePaise: number;
    lienBalancePaise: number;
    openingDepositPaise: number;
    status: string;
    freezeMode: string;
    nomineeName: string | null;
    nomineeRelation: string | null;
    openedAt: string | null;
    approvedAt: string | null;
    approvedBy: string | null;
    productId: string | null;
    productCode: string | null;
    productName: string | null;
    productCategory: string | null;
    branchName: string | null;
    branchCode: string | null;
  }>;
  deposits: Array<{
    id: string;
    type: string;
    certificateNo: string;
    principalPaise: number;
    tenureMonths: number;
    interestRateBps: number;
    maturityDate: string | null;
    maturityAmountPaise: number;
    status: string;
  }>;
  loans: Array<{
    id: string;
    loanNo: string;
    productName: string;
    principalPaise: number;
    outstandingPaise: number;
    interestRateBps: number;
    emiPaise: number;
    status: string;
    nextDueDate: string | null;
  }>;
  cards: Array<{
    id: string;
    type: string;
    maskedNumber: string;
    network: string;
    status: string;
    accountId: string;
  }>;
  chequeBooks: Array<{
    id: string;
    accountId: string;
    startSerial: number;
    endSerial: number;
    leavesUsed: number;
    status: string;
    requestedAt: string | null;
  }>;
  transactions: Array<{
    id: string;
    journalId: string;
    reference: string;
    channel: string;
    narration: string;
    accountNumber: string | null;
    debitPaise: number;
    creditPaise: number;
    status: string;
    postedAt: string | null;
  }>;
  documents: Array<{
    id: string;
    documentType: string;
    documentRefMask: string | null;
    originalFilename: string | null;
    mimeType: string;
    sizeBytes: number;
    verificationStatus: string;
    verifiedBy: string | null;
    rejectionReason: string | null;
    uploadedAt: string | null;
  }>;
  serviceRequests: Array<{
    id: string;
    requestRef: string;
    category: string;
    subject: string;
    description: string;
    priority: string;
    status: string;
    createdByName: string | null;
    resolutionNote: string | null;
    createdAt: string | null;
    resolvedAt: string | null;
  }>;
  approvals: Array<{
    id: string;
    actionType: string;
    title: string;
    summary: string | null;
    amountPaise: number | null;
    status: string;
    makerName: string;
    checkerName: string | null;
    comment: string | null;
    createdAt: string | null;
    decidedAt: string | null;
  }>;
  activity: Array<{
    id: string;
    action: string;
    entityType: string | null;
    entityId: string | null;
    actorName: string | null;
    createdAt: string | null;
  }>;
  products: ProductOption[];
}
