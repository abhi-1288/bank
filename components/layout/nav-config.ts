import type { Portal } from "@/lib/rbac/permissions";
import type { Dictionary } from "@/lib/i18n/translations";

export type IconName =
  | "dashboard"
  | "building"
  | "users"
  | "shield"
  | "activity"
  | "wallet"
  | "user"
  | "clock"
  | "file"
  | "layers"
  | "book"
  | "chart"
  | "alert"
  | "creditCard"
  | "banknote"
  | "arrowLeftRight"
  | "landmark"
  | "settings"
  | "checkSquare"
  | "code"
  | "briefcase"
  | "notifications"
  | "headphones";

export type NavBadgeKey = "approvals" | "kyc" | "serviceRequests" | "notifications";

export interface NavItem {
  label: string;
  labelKey?: keyof Dictionary["nav"];
  href: string;
  icon: IconName;
  permission?: string;
  badgeKey?: NavBadgeKey;
}

export const PORTAL_META: Record<
  Portal,
  { label: string; short: string; base: string; description: string }
> = {
  PLATFORM: {
    label: "Platform Admin",
    short: "Platform",
    base: "/platform",
    description: "Tenant provisioning, bank admin bootstrap, health, and platform audit logs.",
  },
  BANK_ADMIN: {
    label: "Bank Admin",
    short: "Bank Admin",
    base: "/bank-admin",
    description: "Live PostgreSQL overview, branches, employees, products, RBAC, and audit log.",
  },
  HEAD_OFFICE: {
    label: "Head Office",
    short: "Head Office",
    base: "/head-office",
    description: "Bank-wide overview, branches/IFSC, employees, approvals, ledger, compliance, and reports.",
  },
  BRANCH: {
    label: "Branch",
    short: "Branch",
    base: "/branch",
    description: "Customer onboarding, KYC, teller cash management, vault, servicing, and branch queue.",
  },
  CUSTOMER: {
    label: "Customer Banking",
    short: "Customer",
    base: "/customer",
    description: "Accounts, transfers, UPI/FASTag sandbox, FD/RD, loans, cards, statements, and disputes.",
  },
};

export const NAV_ITEMS: Record<Portal, NavItem[]> = {
  PLATFORM: [
    { label: "Overview", labelKey: "overview", href: "/platform", icon: "dashboard" },
    { label: "Tenant Banks", labelKey: "tenants", href: "/platform/tenants", icon: "building", permission: "platform.tenant.read" },
    { label: "System Health", labelKey: "health", href: "/platform/health", icon: "activity", permission: "platform.health.read" },
    { label: "API Docs", labelKey: "apiDocs", href: "/api-docs", icon: "code" },
    { label: "Notifications", href: "/platform/notifications", icon: "notifications", badgeKey: "notifications" },
  ],
  BANK_ADMIN: [
    { label: "Overview", labelKey: "overview", href: "/bank-admin", icon: "dashboard" },
    { label: "Branches", href: "/bank-admin/branches", icon: "building", permission: "tenant.branch.read" },
    { label: "Employees", href: "/bank-admin/employees", icon: "users", permission: "tenant.employee.read" },
    { label: "Products", labelKey: "products", href: "/bank-admin/products", icon: "layers", permission: "tenant.product.manage" },
    { label: "Numbering & Rules", labelKey: "workflows", href: "/bank-admin/settings", icon: "settings", permission: "tenant.workflow.manage" },
    { label: "Customers", href: "/bank-admin/customers", icon: "user", permission: "tenant.customer.read" },
    { label: "Approvals", href: "/bank-admin/approvals", icon: "checkSquare", permission: "tenant.workflow.manage", badgeKey: "approvals" },
    { label: "Audit Log", href: "/bank-admin/audit", icon: "file", permission: "audit.read" },
    { label: "Roles & Access", href: "/bank-admin/access", icon: "shield", permission: "tenant.role.read" },
    { label: "API Docs", labelKey: "apiDocs", href: "/api-docs", icon: "code" },
    { label: "Notifications", href: "/bank-admin/notifications", icon: "notifications", badgeKey: "notifications" },
  ],
  HEAD_OFFICE: [
    { label: "Overview", labelKey: "overview", href: "/head-office", icon: "dashboard" },
    { label: "Branches & IFSC", labelKey: "branches", href: "/head-office/branches", icon: "building", permission: "tenant.branch.read" },
    { label: "Employees", labelKey: "employees", href: "/head-office/employees", icon: "users", permission: "tenant.employee.read" },
    { label: "Approvals", labelKey: "approvals", href: "/head-office/approvals", icon: "checkSquare", permission: "tenant.transaction.approve", badgeKey: "approvals" },
    { label: "General Ledger", labelKey: "ledger", href: "/head-office/ledger", icon: "book", permission: "reports.view" },
    { label: "Reports", labelKey: "reports", href: "/head-office/reports", icon: "chart", permission: "reports.view" },
    { label: "Compliance & Risk", labelKey: "compliance", href: "/head-office/compliance", icon: "alert", permission: "audit.read" },
    { label: "Access Control", labelKey: "access", href: "/head-office/access", icon: "shield", permission: "tenant.role.read" },
    { label: "Notifications", href: "/head-office/notifications", icon: "notifications", badgeKey: "notifications" },
  ],
  BRANCH: [
    { label: "Overview", labelKey: "overview", href: "/branch", icon: "dashboard" },
    { label: "Customer directory", href: "/branch/customers", icon: "users", permission: "tenant.customer.read" },
    { label: "Register customer", href: "/branch/customers/new", icon: "user", permission: "tenant.customer.create" },
    { label: "Account opening", href: "/branch/accounts/open", icon: "wallet", permission: "tenant.account.create" },
    { label: "KYC verification", href: "/branch/kyc", icon: "shield", permission: "tenant.customer.verify", badgeKey: "kyc" },
    { label: "Service requests", href: "/branch/service-requests", icon: "file", permission: "tenant.customer.read", badgeKey: "serviceRequests" },
    { label: "Approval tracking", href: "/branch/approvals", icon: "checkSquare", permission: "portal.branch.access", badgeKey: "approvals" },
    { label: "Teller & Cash", labelKey: "cash", href: "/branch/cash", icon: "banknote", permission: "tenant.cash.manage" },
    { label: "Operations", labelKey: "operations", href: "/branch/operations", icon: "briefcase", permission: "portal.branch.access" },
    { label: "Notifications", href: "/branch/notifications", icon: "notifications", badgeKey: "notifications" },
  ],
  CUSTOMER: [
    { label: "Overview", labelKey: "overview", href: "/customer", icon: "dashboard" },
    { label: "Open an account", href: "/customer/accounts/open", icon: "wallet" },
    { label: "Transfers & UPI", labelKey: "payments", href: "/customer/payments", icon: "arrowLeftRight" },
    { label: "Deposits & Loans", labelKey: "depositsLoans", href: "/customer/deposits-loans", icon: "landmark" },
    { label: "Cards & Services", labelKey: "cardsServices", href: "/customer/cards-services", icon: "creditCard" },
    { label: "Statements", labelKey: "statements", href: "/customer/statements", icon: "file" },
    { label: "Service requests", href: "/customer/service-requests", icon: "headphones" },
    { label: "Profile & Security", labelKey: "profile", href: "/customer/profile", icon: "user" },
    { label: "Notifications", href: "/customer/notifications", icon: "notifications", badgeKey: "notifications" },
  ],
};
