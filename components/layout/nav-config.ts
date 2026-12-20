import type { Portal } from "@/lib/rbac/permissions";

export type IconName =
  | "dashboard"
  | "building"
  | "users"
  | "shield"
  | "activity"
  | "wallet"
  | "user"
  | "clock"
  | "file";

export interface NavItem {
  label: string;
  href: string;
  icon: IconName;
  permission?: string;
}

export const PORTAL_META: Record<Portal, { label: string; short: string; base: string; description: string }> = {
  PLATFORM: {
    label: "Platform Admin",
    short: "Platform",
    base: "/platform",
    description: "Tenant provisioning, platform health and operator control plane.",
  },
  HEAD_OFFICE: {
    label: "Head Office",
    short: "Head Office",
    base: "/head-office",
    description: "Bank-wide configuration, people, branches and oversight.",
  },
  BRANCH: {
    label: "Branch",
    short: "Branch",
    base: "/branch",
    description: "Customer service and daily branch operations.",
  },
  CUSTOMER: {
    label: "Customer Banking",
    short: "Customer",
    base: "/customer",
    description: "Your accounts, payments and service requests.",
  },
};

export const NAV_ITEMS: Record<Portal, NavItem[]> = {
  PLATFORM: [
    { label: "Overview", href: "/platform", icon: "dashboard" },
    { label: "Tenant Banks", href: "/platform/tenants", icon: "building", permission: "platform.tenant.read" },
    { label: "System Health", href: "/platform/health", icon: "activity", permission: "platform.health.read" },
  ],
  HEAD_OFFICE: [
    { label: "Overview", href: "/head-office", icon: "dashboard" },
    { label: "Branches", href: "/head-office/branches", icon: "building", permission: "tenant.branch.read" },
    { label: "Employees", href: "/head-office/employees", icon: "users", permission: "tenant.employee.read" },
    { label: "Access Control", href: "/head-office/access", icon: "shield", permission: "tenant.role.read" },
  ],
  BRANCH: [
    { label: "Overview", href: "/branch", icon: "dashboard" },
    { label: "Customers", href: "/branch/customers", icon: "users", permission: "tenant.customer.read" },
  ],
  CUSTOMER: [
    { label: "Overview", href: "/customer", icon: "dashboard" },
    { label: "My Profile", href: "/customer/profile", icon: "user" },
  ],
};
