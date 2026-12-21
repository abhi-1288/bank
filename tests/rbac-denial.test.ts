import { describe, expect, it } from "vitest";
import {
  hasPermission,
  canAccessPortal,
  permissionsForRoles,
} from "@/lib/rbac/permissions";

describe("Phase 2 RBAC deny-by-default", () => {
  it("denies unknown permissions", () => {
    expect(hasPermission(undefined, "ledger.journal.post")).toBe(false);
    expect(hasPermission([], "ledger.journal.post")).toBe(false);
    expect(hasPermission(["tenant.branch.read"], "ledger.journal.post")).toBe(false);
  });

  it("denies portal access without correct permissions", () => {
    expect(canAccessPortal(["PlatformSuperAdmin"], "CUSTOMER")).toBe(false);
    expect(canAccessPortal(["BANK_ADMIN"], "PLATFORM")).toBe(false);
  });

  it("grants only explicitly assigned role permissions", () => {
    const permissions = permissionsForRoles(["HOBankAdmin"]);
    expect(permissions).toContain("tenant.employee.read");
    expect(permissions).not.toContain("platform.tenant.provision");
  });

  it("ignores unknown role codes", () => {
    expect(permissionsForRoles(["NotARealRole"])).toEqual([]);
    expect(canAccessPortal(["NotARealRole"], "HEAD_OFFICE")).toBe(false);
  });
});