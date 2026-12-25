/**
 * RBAC catalogue and deny-by-default evaluation.
 * Covers all 5 portals: Platform Admin, Bank Admin, Head Office, Branch, Customer.
 */

export const PORTALS = ["PLATFORM", "BANK_ADMIN", "HEAD_OFFICE", "BRANCH", "CUSTOMER"] as const;
export type Portal = (typeof PORTALS)[number];

export type PermissionScope =
  | "OWN_RECORD"
  | "OWN_BRANCH"
  | "ASSIGNED_BRANCHES"
  | "DEPARTMENT"
  | "ENTIRE_BANK"
  | "PLATFORM";

export const PERMISSION_CATALOG = {
  "platform.tenant.provision": "Provision a new tenant bank",
  "platform.tenant.read": "Read tenant registry",
  "platform.tenant.update": "Update tenant status/configuration",
  "platform.user.manage": "Manage platform operator accounts",
  "platform.health.read": "Read platform health summary",
  "portal.platform.access": "Access Platform Admin portal",
  "portal.bank_admin.access": "Access Bank Admin portal",
  "portal.head_office.access": "Access Head Office portal",
  "portal.branch.access": "Access Branch portal",
  "portal.customer.access": "Access Customer portal",
  "tenant.branch.read": "View branches",
  "tenant.branch.create": "Create a branch",
  "tenant.branch.update": "Update a branch",
  "tenant.employee.read": "View employees",
  "tenant.employee.create": "Create an employee identity",
  "tenant.employee.update": "Update an employee identity",
  "tenant.employee.transfer": "Transfer an employee between branches",
  "tenant.employee.promote": "Promote an employee",
  "tenant.customer.read": "View customers",
  "tenant.customer.create": "Create a customer identity",
  "tenant.customer.update": "Update a customer identity",
  "tenant.customer.verify": "Verify customer KYC",
  "tenant.account.create": "Request/open bank accounts",
  "tenant.account.approve": "Approve account opening",
  "tenant.account.freeze": "Freeze or unfreeze accounts",
  "tenant.account.close": "Close bank accounts",
  "tenant.product.manage": "Configure banking products and numbering",
  "tenant.workflow.manage": "Configure approval workflow rules",
  "tenant.transaction.create": "Initiate financial transactions",
  "tenant.transaction.approve": "Approve high-value transactions",
  "tenant.transaction.reverse": "Create compensating reversal entries",
  "tenant.loan.create": "Create loan applications",
  "tenant.loan.verify": "Verify loan eligibility and documents",
  "tenant.loan.approve": "Approve or reject loans",
  "tenant.loan.disburse": "Disburse approved loans",
  "tenant.card.issue": "Approve and issue cards",
  "tenant.card.block": "Block or replace cards",
  "tenant.cash.manage": "Manage teller cash, vault, and day-end",
  "tenant.role.read": "View roles and permissions",
  "tenant.role.manage": "Manage roles and assignments",
  "reports.view": "View financial and operational reports",
  "reports.export": "Export reports as CSV/PDF",
  "audit.read": "Read audit events",
} as const;

export type PermissionCode = keyof typeof PERMISSION_CATALOG;

export const PORTAL_PERMISSION: Record<Portal, PermissionCode> = {
  PLATFORM: "portal.platform.access",
  BANK_ADMIN: "portal.bank_admin.access",
  HEAD_OFFICE: "portal.head_office.access",
  BRANCH: "portal.branch.access",
  CUSTOMER: "portal.customer.access",
};

export interface RoleTemplate {
  name: string;
  scope: Portal;
  defaultDataScope: PermissionScope;
  permissions: PermissionCode[];
}

export const ROLE_TEMPLATES: Record<string, RoleTemplate> = {
  PlatformSuperAdmin: {
    name: "Platform Super Admin",
    scope: "PLATFORM",
    defaultDataScope: "PLATFORM",
    permissions: [
      "portal.platform.access",
      "platform.tenant.provision",
      "platform.tenant.read",
      "platform.tenant.update",
      "platform.user.manage",
      "platform.health.read",
      "audit.read",
    ],
  },
  PlatformOps: {
    name: "Platform Operations",
    scope: "PLATFORM",
    defaultDataScope: "PLATFORM",
    permissions: ["portal.platform.access", "platform.tenant.read", "platform.tenant.update", "platform.health.read"],
  },
  PlatformSupport: {
    name: "Platform Support (restricted)",
    scope: "PLATFORM",
    defaultDataScope: "PLATFORM",
    permissions: ["portal.platform.access", "platform.tenant.read", "platform.health.read"],
  },
  BankAdministrator: {
    name: "Bank Administrator",
    scope: "BANK_ADMIN",
    defaultDataScope: "ENTIRE_BANK",
    permissions: [
      "portal.bank_admin.access",
      "portal.head_office.access",
      "tenant.branch.read",
      "tenant.branch.create",
      "tenant.branch.update",
      "tenant.employee.read",
      "tenant.employee.create",
      "tenant.employee.update",
      "tenant.employee.transfer",
      "tenant.employee.promote",
      "tenant.product.manage",
      "tenant.workflow.manage",
      "tenant.role.read",
      "tenant.role.manage",
      "reports.view",
      "reports.export",
      "audit.read",
    ],
  },
  HOBankAdmin: {
    name: "Head Office Bank Admin",
    scope: "HEAD_OFFICE",
    defaultDataScope: "ENTIRE_BANK",
    permissions: [
      "portal.head_office.access",
      "tenant.branch.read",
      "tenant.branch.create",
      "tenant.branch.update",
      "tenant.employee.read",
      "tenant.employee.create",
      "tenant.employee.update",
      "tenant.employee.transfer",
      "tenant.employee.promote",
      "tenant.customer.read",
      "tenant.customer.create",
      "tenant.customer.verify",
      "tenant.account.approve",
      "tenant.account.freeze",
      "tenant.account.close",
      "tenant.product.manage",
      "tenant.transaction.approve",
      "tenant.transaction.reverse",
      "tenant.loan.approve",
      "tenant.loan.disburse",
      "tenant.card.issue",
      "tenant.role.read",
      "tenant.role.manage",
      "reports.view",
      "reports.export",
      "audit.read",
    ],
  },
  HOComplianceOfficer: {
    name: "Head Office Compliance Officer",
    scope: "HEAD_OFFICE",
    defaultDataScope: "ENTIRE_BANK",
    permissions: [
      "portal.head_office.access",
      "tenant.branch.read",
      "tenant.employee.read",
      "tenant.customer.read",
      "tenant.customer.verify",
      "reports.view",
      "audit.read",
    ],
  },
  HOOpsManager: {
    name: "Head Office Operations Manager",
    scope: "HEAD_OFFICE",
    defaultDataScope: "ENTIRE_BANK",
    permissions: [
      "portal.head_office.access",
      "tenant.branch.read",
      "tenant.branch.create",
      "tenant.branch.update",
      "tenant.employee.read",
      "tenant.employee.create",
      "tenant.customer.read",
      "tenant.transaction.approve",
      "reports.view",
    ],
  },
  HOAuditor: {
    name: "Head Office Auditor",
    scope: "HEAD_OFFICE",
    defaultDataScope: "ENTIRE_BANK",
    permissions: [
      "portal.head_office.access",
      "tenant.branch.read",
      "tenant.employee.read",
      "tenant.customer.read",
      "reports.view",
      "reports.export",
      "audit.read",
    ],
  },
  BranchManager: {
    name: "Branch Manager",
    scope: "BRANCH",
    defaultDataScope: "OWN_BRANCH",
    permissions: [
      "portal.branch.access",
      "tenant.branch.read",
      "tenant.employee.read",
      "tenant.employee.transfer",
      "tenant.employee.promote",
      "tenant.customer.read",
      "tenant.customer.create",
      "tenant.customer.update",
      "tenant.customer.verify",
      "tenant.account.create",
      "tenant.account.approve",
      "tenant.account.freeze",
      "tenant.transaction.create",
      "tenant.transaction.approve",
      "tenant.loan.create",
      "tenant.loan.verify",
      "tenant.card.issue",
      "tenant.card.block",
      "tenant.cash.manage",
      "reports.view",
    ],
  },
  Teller: {
    name: "Teller / Cashier",
    scope: "BRANCH",
    defaultDataScope: "OWN_BRANCH",
    permissions: [
      "portal.branch.access",
      "tenant.customer.read",
      "tenant.transaction.create",
      "tenant.cash.manage",
    ],
  },
  CustomerServiceOfficer: {
    name: "Customer Service Officer",
    scope: "BRANCH",
    defaultDataScope: "OWN_BRANCH",
    permissions: [
      "portal.branch.access",
      "tenant.customer.read",
      "tenant.customer.create",
      "tenant.customer.update",
      "tenant.account.create",
      "tenant.card.issue",
    ],
  },
  LoanOfficer: {
    name: "Loan Officer",
    scope: "BRANCH",
    defaultDataScope: "OWN_BRANCH",
    permissions: [
      "portal.branch.access",
      "tenant.customer.read",
      "tenant.loan.create",
      "tenant.loan.verify",
      "reports.view",
    ],
  },
  RetailCustomer: {
    name: "Retail Customer",
    scope: "CUSTOMER",
    defaultDataScope: "OWN_RECORD",
    permissions: ["portal.customer.access"],
  },
  CorporateCustomer: {
    name: "Corporate Customer",
    scope: "CUSTOMER",
    defaultDataScope: "OWN_RECORD",
    permissions: ["portal.customer.access"],
  },
};

/** Restricted actions where the maker must never be the approver (C-015). */
export const SELF_APPROVAL_RESTRICTED = new Set<string>([
  "tenant.employee.approve",
  "tenant.customer.kyc.approve",
  "tenant.role.manage.approve",
  "branch.cash.adjust.approve",
  "ledger.journal.reverse.approve",
  "ACCOUNT_OPEN",
  "ACCOUNT_FREEZE",
  "ACCOUNT_CLOSE",
  "LOAN_APPROVAL",
  "EMPLOYEE_TRANSFER",
  "EMPLOYEE_PROMOTION",
  "JOURNAL_REVERSAL",
  "HIGH_VALUE_TRANSFER",
  "CARD_ISSUE",
  "CHEQUE_BOOK",
  "DEMAND_DRAFT",
  "KYC_VERIFY",
]);

/** Deny by default: an unknown code or role never grants access. */
export function hasPermission(granted: readonly string[] | null | undefined, code: string): boolean {
  if (!granted) return false;
  return granted.includes(code);
}

export function permissionsForRoles(roleCodes: readonly string[] | null | undefined): string[] {
  if (!roleCodes) return [];
  const set = new Set<string>();
  for (const code of roleCodes) {
    const template = ROLE_TEMPLATES[code];
    if (!template) continue;
    for (const permission of template.permissions) set.add(permission);
  }
  return [...set].sort();
}

export function canAccessPortal(roleCodes: readonly string[] | null | undefined, portal: Portal): boolean {
  return hasPermission(permissionsForRoles(roleCodes), PORTAL_PERMISSION[portal]);
}

export function isSelfApproval(actorUserId: string, makerUserId: string | null | undefined, permissionCode: string): boolean {
  if (!makerUserId) return false;
  return SELF_APPROVAL_RESTRICTED.has(permissionCode) && actorUserId === makerUserId;
}

export function assertNotSelfApproval(
  actorUserId: string,
  makerUserId: string | null | undefined,
  permissionCode: string,
): void {
  if (isSelfApproval(actorUserId, makerUserId, permissionCode)) {
    throw new Error("SELF_APPROVAL_DENIED: the maker cannot approve their own restricted action");
  }
}

export function rolesForScope(scope: RoleTemplate["scope"]): string[] {
  return Object.entries(ROLE_TEMPLATES)
    .filter(([, template]) => template.scope === scope)
    .map(([code]) => code);
}
