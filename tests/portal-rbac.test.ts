import { describe, expect, it } from "vitest";
import {
  assertNotSelfApproval,
  canAccessPortal,
  hasPermission,
  permissionsForRoles,
  type Portal,
} from "@/lib/rbac/permissions";
import { NAV_ITEMS } from "@/components/layout/nav-config";

function visibleHrefs(roleCodes: string[], portal: Portal): string[] {
  const perms = permissionsForRoles(roleCodes);
  return NAV_ITEMS[portal]
    .filter((item) => !item.permission || hasPermission(perms, item.permission))
    .map((item) => item.href);
}

describe("Portal RBAC & Role Matrix (9 required roles + Auditor)", () => {
  it("grants PlatformSuperAdmin only PLATFORM portal access", () => {
    expect(canAccessPortal(["PlatformSuperAdmin"], "PLATFORM")).toBe(true);
    expect(canAccessPortal(["PlatformSuperAdmin"], "BANK_ADMIN")).toBe(false);
    expect(canAccessPortal(["PlatformSuperAdmin"], "HEAD_OFFICE")).toBe(false);
    expect(canAccessPortal(["PlatformSuperAdmin"], "BRANCH")).toBe(false);
    expect(canAccessPortal(["PlatformSuperAdmin"], "CUSTOMER")).toBe(false);
    const perms = permissionsForRoles(["PlatformSuperAdmin"]);
    expect(hasPermission(perms, "platform.tenant.provision")).toBe(true);
    expect(hasPermission(perms, "tenant.cash.manage")).toBe(false);
  });

  it("grants BankAdministrator BANK_ADMIN and HEAD_OFFICE portals without cash teller powers", () => {
    expect(canAccessPortal(["BankAdministrator"], "BANK_ADMIN")).toBe(true);
    expect(canAccessPortal(["BankAdministrator"], "HEAD_OFFICE")).toBe(true);
    expect(canAccessPortal(["BankAdministrator"], "PLATFORM")).toBe(false);
    expect(canAccessPortal(["BankAdministrator"], "BRANCH")).toBe(false);
    const perms = permissionsForRoles(["BankAdministrator"]);
    expect(hasPermission(perms, "tenant.branch.create")).toBe(true);
    expect(hasPermission(perms, "tenant.employee.create")).toBe(true);
    expect(hasPermission(perms, "tenant.cash.manage")).toBe(false);
  });

  it("grants HOBankAdmin HEAD_OFFICE access including approvals, ledger reversal, and loan approval", () => {
    expect(canAccessPortal(["HOBankAdmin"], "HEAD_OFFICE")).toBe(true);
    expect(canAccessPortal(["HOBankAdmin"], "PLATFORM")).toBe(false);
    const perms = permissionsForRoles(["HOBankAdmin"]);
    expect(hasPermission(perms, "tenant.transaction.approve")).toBe(true);
    expect(hasPermission(perms, "tenant.transaction.reverse")).toBe(true);
    expect(hasPermission(perms, "tenant.loan.approve")).toBe(true);
  });

  it("grants BranchManager BRANCH portal with customer, account, cash, and approval permissions", () => {
    expect(canAccessPortal(["BranchManager"], "BRANCH")).toBe(true);
    expect(canAccessPortal(["BranchManager"], "HEAD_OFFICE")).toBe(false);
    expect(visibleHrefs(["BranchManager"], "BRANCH")).toEqual([
      "/branch",
      "/branch/customers",
      "/branch/customers/new",
      "/branch/accounts/open",
      "/branch/kyc",
      "/branch/service-requests",
      "/branch/approvals",
      "/branch/cash",
      "/branch/operations",
      "/branch/notifications",
    ]);
  });

  it("allows Priya Sharma (Teller) into BRANCH with cash drawer but no customer creation or KYC verify", () => {
    expect(canAccessPortal(["Teller"], "BRANCH")).toBe(true);
    const perms = permissionsForRoles(["Teller"]);
    expect(hasPermission(perms, "tenant.cash.manage")).toBe(true);
    expect(hasPermission(perms, "tenant.transaction.create")).toBe(true);
    expect(hasPermission(perms, "tenant.customer.create")).toBe(false);
    expect(hasPermission(perms, "tenant.customer.verify")).toBe(false);
    const hrefs = visibleHrefs(["Teller"], "BRANCH");
    expect(hrefs).toContain("/branch/cash");
    expect(hrefs).not.toContain("/branch/customers/new");
    expect(hrefs).not.toContain("/branch/accounts/open");
    expect(hrefs).not.toContain("/branch/kyc");
  });

  it("allows Alex Morgan (CustomerServiceOfficer) into BRANCH with onboarding but no Teller & Cash or KYC verify nav", () => {
    expect(canAccessPortal(["CustomerServiceOfficer"], "BRANCH")).toBe(true);
    const perms = permissionsForRoles(["CustomerServiceOfficer"]);
    expect(hasPermission(perms, "tenant.customer.create")).toBe(true);
    expect(hasPermission(perms, "tenant.account.create")).toBe(true);
    expect(hasPermission(perms, "tenant.customer.verify")).toBe(false);
    expect(hasPermission(perms, "tenant.cash.manage")).toBe(false);
    const hrefs = visibleHrefs(["CustomerServiceOfficer"], "BRANCH");
    expect(hrefs).toContain("/branch/customers");
    expect(hrefs).toContain("/branch/customers/new");
    expect(hrefs).toContain("/branch/accounts/open");
    expect(hrefs).toContain("/branch/service-requests");
    expect(hrefs).toContain("/branch/approvals");
    expect(hrefs).not.toContain("/branch/kyc");
    expect(hrefs).not.toContain("/branch/cash");
  });

  it("allows LoanOfficer into BRANCH with loan create/verify but no cash or admin powers", () => {
    expect(canAccessPortal(["LoanOfficer"], "BRANCH")).toBe(true);
    const perms = permissionsForRoles(["LoanOfficer"]);
    expect(hasPermission(perms, "tenant.loan.create")).toBe(true);
    expect(hasPermission(perms, "tenant.loan.verify")).toBe(true);
    expect(hasPermission(perms, "tenant.loan.approve")).toBe(false);
    expect(hasPermission(perms, "tenant.cash.manage")).toBe(false);
    expect(hasPermission(perms, "tenant.account.freeze")).toBe(false);
    expect(visibleHrefs(["LoanOfficer"], "BRANCH")).not.toContain("/branch/cash");
  });

  it("restricts HOComplianceOfficer to audit/compliance/KYC without transaction approval or role management", () => {
    expect(canAccessPortal(["HOComplianceOfficer"], "HEAD_OFFICE")).toBe(true);
    const perms = permissionsForRoles(["HOComplianceOfficer"]);
    expect(hasPermission(perms, "audit.read")).toBe(true);
    expect(hasPermission(perms, "tenant.customer.verify")).toBe(true);
    expect(hasPermission(perms, "tenant.transaction.approve")).toBe(false);
    const hrefs = visibleHrefs(["HOComplianceOfficer"], "HEAD_OFFICE");
    expect(hrefs).toContain("/head-office/compliance");
    expect(hrefs).not.toContain("/head-office/approvals");
    expect(hrefs).not.toContain("/head-office/access");
  });

  it("restricts HOAuditor to read-only reports & audit trail", () => {
    expect(canAccessPortal(["HOAuditor"], "HEAD_OFFICE")).toBe(true);
    const hrefs = visibleHrefs(["HOAuditor"], "HEAD_OFFICE");
    expect(hrefs).toContain("/head-office/reports");
    expect(hrefs).toContain("/head-office/compliance");
    expect(hrefs).not.toContain("/head-office/approvals");
  });

  it("restricts RetailCustomer strictly to CUSTOMER portal", () => {
    expect(canAccessPortal(["RetailCustomer"], "CUSTOMER")).toBe(true);
    expect(canAccessPortal(["RetailCustomer"], "BRANCH")).toBe(false);
    expect(canAccessPortal(["RetailCustomer"], "HEAD_OFFICE")).toBe(false);
    expect(canAccessPortal(["RetailCustomer"], "BANK_ADMIN")).toBe(false);
    expect(canAccessPortal(["RetailCustomer"], "PLATFORM")).toBe(false);
  });

  it("denies unknown roles by default", () => {
    expect(permissionsForRoles(["NonExistentRole"])).toEqual([]);
    expect(canAccessPortal(["NonExistentRole"], "CUSTOMER")).toBe(false);
  });

  it("blocks maker-checker self-approval on restricted actions", () => {
    expect(() => assertNotSelfApproval("EMP-1", "EMP-1", "LOAN_APPROVAL")).toThrow("SELF_APPROVAL_DENIED");
    expect(() => assertNotSelfApproval("EMP-1", "EMP-1", "JOURNAL_REVERSAL")).toThrow("SELF_APPROVAL_DENIED");
    expect(() => assertNotSelfApproval("EMP-2", "EMP-1", "LOAN_APPROVAL")).not.toThrow();
  });
});
