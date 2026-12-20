/**
 * RBAC catalogue and deny-by-default evaluation.
 * PROPOSED DESIGN: templates are seeds, not immutable business policy (O-014).
 * This module is pure so it can be unit tested without a database.
 */

export const PORTALS = ["PLATFORM", "HEAD_OFFICE", "BRANCH", "CUSTOMER"] as const;
export type Portal = (typeof PORTALS)[number];

export const PERMISSION_CATALOG = {
  "platform.tenant.provision": "Provision a new tenant bank",
  "platform.tenant.read": "Read tenant registry",
  "platform.tenant.update": "Update tenant status/configuration",
  "platform.user.manage": "Manage platform operator accounts",
  "platform.health.read": "Read platform health summary",
  "portal.platform.access": "Access Platform Admin portal",
  "portal.head_office.access": "Access Head Office portal",
  "portal.branch.access": "Access Branch portal",
  "portal.customer.access": "Access Customer portal",
  "tenant.branch.read": "View branches",
  "tenant.branch.create": "Create a branch",
  "tenant.branch.update": "Update a branch",
  "tenant.employee.read": "View employees",
  "tenant.employee.create": "Create an employee identity",
  "tenant.employee.update": "Update an employee identity",
  "tenant.customer.read": "View customers",
  "tenant.customer.create": "Create a customer identity",
  "tenant.customer.update": "Update a customer identity",
  "tenant.role.read": "View roles and permissions",
  "tenant.role.manage": "Manage roles and assignments",
  "audit.read": "Read audit events",
} as const;

export type PermissionCode = keyof typeof PERMISSION_CATALOG;

export const PORTAL_PERMISSION: Record<Portal, PermissionCode> = {
  PLATFORM: "portal.platform.access",
  HEAD_OFFICE: "portal.head_office.access",
  BRANCH: "portal.branch.access",
  CUSTOMER: "portal.customer.access",
};

export interface RoleTemplate {
  name: string;
  scope: "PLATFORM" | "HEAD_OFFICE" | "BRANCH" | "CUSTOMER";
  permissions: PermissionCode[];
}

export const ROLE_TEMPLATES: Record<string, RoleTemplate> = {
  PlatformSuperAdmin: {
    name: "Platform Super Admin",
    scope: "PLATFORM",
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
    permissions: ["portal.platform.access", "platform.tenant.read", "platform.tenant.update", "platform.health.read"],
  },
  PlatformSupport: {
    name: "Platform Support (restricted)",
    scope: "PLATFORM",
    permissions: ["portal.platform.access", "platform.tenant.read", "platform.health.read"],
  },
  HOBankAdmin: {
    name: "Head Office Bank Admin",
    scope: "HEAD_OFFICE",
    permissions: [
      "portal.head_office.access",
      "tenant.branch.read", "tenant.branch.create", "tenant.branch.update",
      "tenant.employee.read", "tenant.employee.create", "tenant.employee.update",
      "tenant.customer.read", "tenant.customer.create",
      "tenant.role.read", "tenant.role.manage", "audit.read",
    ],
  },
  HOComplianceOfficer: {
    name: "Head Office Compliance Officer",
    scope: "HEAD_OFFICE",
    permissions: ["portal.head_office.access", "tenant.branch.read", "tenant.employee.read", "tenant.customer.read", "audit.read"],
  },
  HOOpsManager: {
    name: "Head Office Operations Manager",
    scope: "HEAD_OFFICE",
    permissions: [
      "portal.head_office.access", "tenant.branch.read", "tenant.branch.create", "tenant.branch.update",
      "tenant.employee.read", "tenant.employee.create", "tenant.customer.read",
    ],
  },
  HOAuditor: {
    name: "Head Office Auditor",
    scope: "HEAD_OFFICE",
    permissions: ["portal.head_office.access", "tenant.branch.read", "tenant.employee.read", "tenant.customer.read", "audit.read"],
  },
  BranchManager: {
    name: "Branch Manager",
    scope: "BRANCH",
    permissions: [
      "portal.branch.access", "tenant.branch.read", "tenant.employee.read",
      "tenant.customer.read", "tenant.customer.create", "tenant.customer.update",
    ],
  },
  Teller: {
    name: "Teller / Cashier",
    scope: "BRANCH",
    permissions: ["portal.branch.access", "tenant.customer.read"],
  },
  CustomerServiceOfficer: {
    name: "Customer Service Officer",
    scope: "BRANCH",
    permissions: ["portal.branch.access", "tenant.customer.read", "tenant.customer.create", "tenant.customer.update"],
  },
  RetailCustomer: {
    name: "Retail Customer",
    scope: "CUSTOMER",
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
