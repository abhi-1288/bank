import { describe, expect, it } from "vitest";
import {
  assertNotSelfApproval,
  canAccessPortal,
  hasPermission,
  isSelfApproval,
  permissionsForRoles,
  ROLE_TEMPLATES,
} from "@/lib/rbac/permissions";

describe("RBAC deny-by-default", () => {
  it("never grants an unknown permission", () => {
    expect(hasPermission(undefined, "ledger.journal.post")).toBe(false);
    expect(hasPermission([], "ledger.journal.post")).toBe(false);
    expect(hasPermission(["tenant.branch.read"], "ledger.journal.post")).toBe(false);
  });

  it("grants only explicitly assigned permissions", () => {
    const permissions = permissionsForRoles(["HOBankAdmin"]);
    expect(permissions).toContain("tenant.employee.read");
    expect(permissions).not.toContain("platform.tenant.provision");
  });

  it("ignores unknown role codes", () => {
    expect(permissionsForRoles(["NotARealRole"])).toEqual([]);
    expect(canAccessPortal(["NotARealRole"], "HEAD_OFFICE")).toBe(false);
  });

  it("gates each portal with its own permission", () => {
    expect(canAccessPortal(["PlatformSuperAdmin"], "PLATFORM")).toBe(true);
    expect(canAccessPortal(["PlatformSuperAdmin"], "BRANCH")).toBe(false);
    expect(canAccessPortal(["RetailCustomer"], "CUSTOMER")).toBe(true);
    expect(canAccessPortal(["RetailCustomer"], "HEAD_OFFICE")).toBe(false);
  });

  it("keeps platform roles out of tenant role templates", () => {
    const tenantScopes = Object.values(ROLE_TEMPLATES).map((role) => role.scope);
    expect(tenantScopes).toContain("BRANCH");
    expect(tenantScopes).toContain("HEAD_OFFICE");
    expect(ROLE_TEMPLATES.PlatformSuperAdmin.scope).toBe("PLATFORM");
  });

  it("blocks self-approval only for restricted actions", () => {
    expect(isSelfApproval("u1", "u1", "tenant.customer.kyc.approve")).toBe(true);
    expect(isSelfApproval("u1", "u2", "tenant.customer.kyc.approve")).toBe(false);
    expect(isSelfApproval("u1", "u1", "tenant.customer.read")).toBe(false);
    expect(() => assertNotSelfApproval("u1", "u1", "ledger.journal.reverse.approve")).toThrow(/SELF_APPROVAL_DENIED/);
    expect(() => assertNotSelfApproval("u1", "u2", "ledger.journal.reverse.approve")).not.toThrow();
  });
});
