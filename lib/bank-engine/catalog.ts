import type { ProductCategory } from "@/lib/bank-engine/types";

export const DEPARTMENTS_CATALOG: Array<{ name: string; designations: string[] }> = [
  {
    name: "Top Management and Leadership",
    designations: [
      "Chairman",
      "Managing Director",
      "Chief Executive Officer",
      "Executive Director",
      "Chief Operating Officer",
      "Chief Financial Officer",
      "Chief Risk Officer",
      "Chief Technology Officer",
      "Chief Information Security Officer",
      "Chief Compliance Officer",
    ],
  },
  {
    name: "Branch Management",
    designations: [
      "Branch Manager",
      "Deputy Branch Manager",
      "Assistant Branch Manager",
      "Operations Manager",
      "Service Manager",
      "Relationship Manager",
    ],
  },
  {
    name: "Customer Service and Front Office",
    designations: [
      "Customer Service Executive",
      "Customer Relationship Officer",
      "Bank Teller",
      "Cashier",
      "Receptionist",
      "Account Opening Officer",
      "KYC Officer",
      "Customer Support Executive",
      "Complaint Resolution Officer",
    ],
  },
  {
    name: "Cash and Transaction Operations",
    designations: [
      "Cash Officer",
      "Vault Custodian",
      "Clearing Officer",
      "Remittance Officer",
      "Payment Processing Officer",
      "Reconciliation Officer",
      "ATM Operations Officer",
    ],
  },
  {
    name: "Loans and Credit",
    designations: [
      "Loan Officer",
      "Credit Officer",
      "Credit Analyst",
      "Loan Processing Executive",
      "Loan Verification Officer",
      "Mortgage Officer",
      "Personal Loan Officer",
      "Business Loan Officer",
      "Loan Recovery Officer",
      "Collections Officer",
      "Credit Manager",
    ],
  },
  {
    name: "Accounts, Finance and Audit",
    designations: [
      "Accountant",
      "Finance Officer",
      "Internal Auditor",
      "External Audit Coordinator",
      "Taxation Officer",
      "Financial Controller",
      "Treasury Officer",
    ],
  },
  {
    name: "Compliance, Risk and Legal",
    designations: [
      "Compliance Officer",
      "AML Officer",
      "Fraud Detection Officer",
      "Risk Analyst",
      "Risk Manager",
      "Legal Officer",
      "Vigilance Officer",
      "Regulatory Reporting Officer",
    ],
  },
  {
    name: "IT and Technology",
    designations: [
      "IT Manager",
      "Software Developer",
      "Backend Developer",
      "Frontend Developer",
      "Mobile App Developer",
      "Database Administrator",
      "System Administrator",
      "Network Engineer",
      "Cybersecurity Analyst",
      "IT Support Executive",
      "DevOps Engineer",
      "QA Engineer",
      "Data Analyst",
      "Data Scientist",
    ],
  },
  {
    name: "Sales and Marketing",
    designations: [
      "Sales Manager",
      "Sales Executive",
      "Marketing Manager",
      "Digital Marketing Executive",
      "Product Manager",
      "Wealth Manager",
      "Insurance Sales Officer",
      "Investment Advisor",
    ],
  },
  {
    name: "Trade Finance and International Banking",
    designations: [
      "Trade Finance Officer",
      "Foreign Exchange Officer",
      "International Banking Officer",
      "Letter of Credit Officer",
      "Bank Guarantee Officer",
      "SWIFT Operations Officer",
    ],
  },
  {
    name: "HR and Administration",
    designations: [
      "HR Manager",
      "Recruitment Officer",
      "Training Officer",
      "Payroll Officer",
      "Admin Officer",
      "Procurement Officer",
      "Facilities Manager",
    ],
  },
  {
    name: "Security and Physical Operations",
    designations: [
      "Security Manager",
      "Security Guard",
      "CCTV Monitoring Officer",
      "ATM Security Officer",
      "Fire and Safety Officer",
    ],
  },
  {
    name: "Specialized Banking",
    designations: [
      "Agricultural Banking Officer",
      "Priority Banking Officer",
      "NRI Banking Officer",
      "Pension Officer",
      "Government Banking Officer",
      "Corporate Banking Manager",
      "SME Banking Officer",
      "Financial Inclusion Officer",
    ],
  },
];

export interface ProductSeedTemplate {
  code: string;
  productTypeCode: string;
  name: string;
  category: ProductCategory;
  rateBps: number;
  minBalancePaise: number;
  feePaise: number;
  tenureMin: number;
  tenureMax: number;
}

export const MASTER_PRODUCT_CATALOG: ProductSeedTemplate[] = [
  // Deposit accounts (13)
  { code: "SAV-REG", productTypeCode: "01", name: "Savings Account", category: "DEPOSIT", rateBps: 350, minBalancePaise: 500000, feePaise: 0, tenureMin: 0, tenureMax: 0 },
  { code: "CUR-BIZ", productTypeCode: "02", name: "Current Account", category: "DEPOSIT", rateBps: 0, minBalancePaise: 1000000, feePaise: 50000, tenureMin: 0, tenureMax: 0 },
  { code: "SAV-SAL", productTypeCode: "01", name: "Salary Account", category: "DEPOSIT", rateBps: 375, minBalancePaise: 0, feePaise: 0, tenureMin: 0, tenureMax: 0 },
  { code: "SAV-BSBD", productTypeCode: "01", name: "Basic Savings Account (BSBD)", category: "DEPOSIT", rateBps: 300, minBalancePaise: 0, feePaise: 0, tenureMin: 0, tenureMax: 0 },
  { code: "SAV-JNT", productTypeCode: "01", name: "Joint Account", category: "DEPOSIT", rateBps: 350, minBalancePaise: 500000, feePaise: 0, tenureMin: 0, tenureMax: 0 },
  { code: "SAV-MNR", productTypeCode: "01", name: "Minor Account", category: "DEPOSIT", rateBps: 400, minBalancePaise: 0, feePaise: 0, tenureMin: 0, tenureMax: 0 },
  { code: "SAV-SNR", productTypeCode: "01", name: "Senior Citizen Account", category: "DEPOSIT", rateBps: 425, minBalancePaise: 250000, feePaise: 0, tenureMin: 0, tenureMax: 0 },
  { code: "SAV-NRI", productTypeCode: "01", name: "NRI Account (NRE/NRO)", category: "DEPOSIT", rateBps: 350, minBalancePaise: 1000000, feePaise: 0, tenureMin: 0, tenureMax: 0 },
  { code: "DEP-FD", productTypeCode: "03", name: "Fixed Deposit (FD)", category: "DEPOSIT", rateBps: 710, minBalancePaise: 1000000, feePaise: 0, tenureMin: 3, tenureMax: 120 },
  { code: "DEP-RD", productTypeCode: "04", name: "Recurring Deposit (RD)", category: "DEPOSIT", rateBps: 685, minBalancePaise: 100000, feePaise: 0, tenureMin: 6, tenureMax: 120 },
  { code: "DEP-TAX", productTypeCode: "03", name: "Tax-Saving Deposit (5Y)", category: "DEPOSIT", rateBps: 725, minBalancePaise: 500000, feePaise: 0, tenureMin: 60, tenureMax: 60 },
  { code: "DEP-SWP", productTypeCode: "03", name: "Sweep-In Deposit", category: "DEPOSIT", rateBps: 660, minBalancePaise: 2500000, feePaise: 0, tenureMin: 6, tenureMax: 60 },
  { code: "DEP-BIZ", productTypeCode: "02", name: "Business Deposit", category: "DEPOSIT", rateBps: 525, minBalancePaise: 10000000, feePaise: 0, tenureMin: 3, tenureMax: 36 },
  // Credit and lending products (12)
  { code: "LN-PER", productTypeCode: "05", name: "Personal Loan", category: "LENDING", rateBps: 1125, minBalancePaise: 5000000, feePaise: 250000, tenureMin: 12, tenureMax: 60 },
  { code: "LN-HOM", productTypeCode: "05", name: "Home Loan", category: "LENDING", rateBps: 865, minBalancePaise: 50000000, feePaise: 1000000, tenureMin: 60, tenureMax: 360 },
  { code: "LN-CAR", productTypeCode: "05", name: "Car Loan", category: "LENDING", rateBps: 915, minBalancePaise: 20000000, feePaise: 350000, tenureMin: 12, tenureMax: 84 },
  { code: "LN-EDU", productTypeCode: "05", name: "Education Loan", category: "LENDING", rateBps: 895, minBalancePaise: 10000000, feePaise: 100000, tenureMin: 12, tenureMax: 180 },
  { code: "LN-GLD", productTypeCode: "05", name: "Gold Loan", category: "LENDING", rateBps: 950, minBalancePaise: 2500000, feePaise: 50000, tenureMin: 3, tenureMax: 36 },
  { code: "LN-LFD", productTypeCode: "05", name: "Loan Against FD", category: "LENDING", rateBps: 810, minBalancePaise: 5000000, feePaise: 25000, tenureMin: 3, tenureMax: 60 },
  { code: "LN-LAP", productTypeCode: "05", name: "Loan Against Property", category: "LENDING", rateBps: 990, minBalancePaise: 100000000, feePaise: 1500000, tenureMin: 36, tenureMax: 180 },
  { code: "LN-BIZ", productTypeCode: "05", name: "Business Loan", category: "LENDING", rateBps: 1250, minBalancePaise: 50000000, feePaise: 500000, tenureMin: 12, tenureMax: 60 },
  { code: "LN-AGR", productTypeCode: "05", name: "Agricultural Loan", category: "LENDING", rateBps: 700, minBalancePaise: 10000000, feePaise: 0, tenureMin: 6, tenureMax: 60 },
  { code: "LN-MSM", productTypeCode: "05", name: "MSME Loan", category: "LENDING", rateBps: 1075, minBalancePaise: 25000000, feePaise: 300000, tenureMin: 12, tenureMax: 84 },
  { code: "CR-OD", productTypeCode: "06", name: "Overdraft Facility", category: "LENDING", rateBps: 1150, minBalancePaise: 10000000, feePaise: 200000, tenureMin: 12, tenureMax: 36 },
  { code: "CR-CC", productTypeCode: "07", name: "Cash Credit Limit", category: "LENDING", rateBps: 1190, minBalancePaise: 50000000, feePaise: 500000, tenureMin: 12, tenureMax: 36 },
  // Cards (5)
  { code: "CRD-ATM", productTypeCode: "08", name: "ATM Card", category: "CARD", rateBps: 0, minBalancePaise: 0, feePaise: 15000, tenureMin: 60, tenureMax: 60 },
  { code: "CRD-DEB", productTypeCode: "08", name: "RuPay Debit Card", category: "CARD", rateBps: 0, minBalancePaise: 0, feePaise: 25000, tenureMin: 60, tenureMax: 60 },
  { code: "CRD-CRD", productTypeCode: "08", name: "Platinum Credit Card", category: "CARD", rateBps: 3600, minBalancePaise: 0, feePaise: 100000, tenureMin: 36, tenureMax: 36 },
  { code: "CRD-VRT", productTypeCode: "08", name: "Virtual Card", category: "CARD", rateBps: 0, minBalancePaise: 0, feePaise: 0, tenureMin: 24, tenureMax: 24 },
  { code: "CRD-PRP", productTypeCode: "08", name: "Prepaid Gift Card", category: "CARD", rateBps: 0, minBalancePaise: 0, feePaise: 10000, tenureMin: 24, tenureMax: 24 },
  // Other products (7)
  { code: "OTH-LCK", productTypeCode: "09", name: "Bank Locker (Safe Deposit)", category: "OTHER", rateBps: 0, minBalancePaise: 0, feePaise: 250000, tenureMin: 12, tenureMax: 120 },
  { code: "OTH-DEM", productTypeCode: "09", name: "Demat Services (Partner Adapter)", category: "OTHER", rateBps: 0, minBalancePaise: 0, feePaise: 50000, tenureMin: 12, tenureMax: 12 },
  { code: "OTH-INS", productTypeCode: "09", name: "Insurance Services", category: "OTHER", rateBps: 0, minBalancePaise: 0, feePaise: 0, tenureMin: 12, tenureMax: 360 },
  { code: "OTH-MF", productTypeCode: "09", name: "Mutual Fund Distribution", category: "OTHER", rateBps: 0, minBalancePaise: 0, feePaise: 0, tenureMin: 1, tenureMax: 360 },
  { code: "OTH-PEN", productTypeCode: "09", name: "Pension Services (NPS)", category: "OTHER", rateBps: 0, minBalancePaise: 0, feePaise: 0, tenureMin: 12, tenureMax: 480 },
  { code: "OTH-FX", productTypeCode: "09", name: "Forex Services", category: "OTHER", rateBps: 0, minBalancePaise: 0, feePaise: 50000, tenureMin: 0, tenureMax: 0 },
  { code: "OTH-TF", productTypeCode: "09", name: "Trade Finance (LC / BG)", category: "OTHER", rateBps: 0, minBalancePaise: 0, feePaise: 150000, tenureMin: 3, tenureMax: 36 },
];
