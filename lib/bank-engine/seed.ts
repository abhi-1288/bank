import type { BankAppStoreState, LedgerAccount } from "@/lib/bank-engine/types";

/**
 * Clean-slate store initializer.
 * All dummy banks, fake customers, fake accounts, fake balances, and demo credentials
 * have been removed. Real banks and users are created through signup & Bank Owner setup.
 */
export const DEMO_ACCOUNTS: Array<{
  portal: "PLATFORM" | "BANK_ADMIN" | "HEAD_OFFICE" | "BRANCH" | "CUSTOMER";
  label: string;
  tenantCode: string;
  email: string;
  name: string;
}> = [];

export function createZeroBalanceLedgerForBank(bankId: string): LedgerAccount[] {
  return [
    { id: `${bankId}-gl-1001`, bankId, code: "1001", name: "Cash & Branch Vault", type: "ASSET", balancePaise: 0 },
    { id: `${bankId}-gl-1002`, bankId, code: "1002", name: "Clearing Settlement Suspense", type: "ASSET", balancePaise: 0 },
    { id: `${bankId}-gl-1101`, bankId, code: "1101", name: "Loans & Advances Portfolio", type: "ASSET", balancePaise: 0 },
    { id: `${bankId}-gl-2001`, bankId, code: "2001", name: "Customer Demand Deposits", type: "LIABILITY", balancePaise: 0 },
    { id: `${bankId}-gl-2002`, bankId, code: "2002", name: "Fixed & Recurring Deposits", type: "LIABILITY", balancePaise: 0 },
    { id: `${bankId}-gl-2003`, bankId, code: "2003", name: "Demand Drafts Payable", type: "LIABILITY", balancePaise: 0 },
    { id: `${bankId}-gl-3001`, bankId, code: "3001", name: "Bank Capital & Reserves", type: "EQUITY", balancePaise: 0 },
    { id: `${bankId}-gl-4001`, bankId, code: "4001", name: "Fee & Commission Income", type: "INCOME", balancePaise: 0 },
    { id: `${bankId}-gl-4002`, bankId, code: "4002", name: "Interest Income (Loans)", type: "INCOME", balancePaise: 0 },
    { id: `${bankId}-gl-5001`, bankId, code: "5001", name: "Interest Expense (Deposits)", type: "EXPENSE", balancePaise: 0 },
  ];
}

export function createInitialSeedState(): BankAppStoreState {
  return {
    banks: [],
    bankAdmins: [],
    branches: [],
    employees: [],
    customers: [],
    products: [],
    accountSequences: {},
    accounts: [],
    ledgerAccounts: [],
    journals: [],
    deposits: [],
    loans: [],
    cards: [],
    chequeBooks: [],
    demandDrafts: [],
    beneficiaries: [],
    upiProfiles: [],
    fastags: [],
    standingInstructions: [],
    corporateBatches: [],
    workflowRules: [],
    approvals: [],
    cashTills: [],
    disputes: [],
    notifications: [],
    circulars: [],
    fraudAlerts: [],
    auditLogs: [],
    users: [],
    sessions: [],
  };
}
