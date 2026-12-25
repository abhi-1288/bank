import { beforeEach, describe, expect, it, vi } from "vitest";

const { clientQueryMock, withTenantMock } = vi.hoisted(() => ({
  clientQueryMock: vi.fn(),
  withTenantMock: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth/password", () => ({
  hashPassword: vi.fn().mockResolvedValue("hashed-password"),
}));
vi.mock("@/lib/db/pool", () => ({
  withTenant: withTenantMock,
}));

import { createCustomerIdentity } from "@/lib/identity/create";

describe("PostgreSQL customer identity creation", () => {
  beforeEach(() => {
    clientQueryMock.mockReset();
    withTenantMock.mockReset();
    clientQueryMock.mockImplementation(async (sql: string) => {
      if (sql.includes("FROM banking.employees")) {
        return {
          rows: [
            {
              branch_id: "branch-server-1",
              branch_code: "BR001",
              name: "Main Branch",
              ifsc: "BANK0000001",
              city: "Pune",
              status: "ACTIVE",
            },
          ],
          rowCount: 1,
        };
      }
      if (sql.includes("SELECT role_id FROM banking.roles")) return { rows: [{ role_id: "role-1" }], rowCount: 1 };
      if (sql.includes("SELECT 1 FROM banking.users")) return { rows: [], rowCount: 0 };
      if (sql.includes("SELECT customer_id FROM banking.customers")) return { rows: [], rowCount: 0 };
      if (sql.includes("FROM banking.branches")) return { rows: [{ branch_id: "branch-server-1" }], rowCount: 1 };
      if (sql.includes("INSERT INTO banking.users")) return { rows: [{ user_id: "user-1" }], rowCount: 1 };
      if (sql.includes("INSERT INTO banking.customers")) {
        return { rows: [{ customer_id: "customer-1", customer_no: "CUST-1", status: "KYC_PENDING" }], rowCount: 1 };
      }
      if (sql.includes("INSERT INTO public.approval_requests")) {
        return { rows: [{ id: "approval-1" }], rowCount: 1 };
      }
      return { rows: [], rowCount: 0 };
    });
    withTenantMock.mockImplementation((_tenantId: string, operation: (client: unknown) => unknown) =>
      operation({ query: clientQueryMock }),
    );
  });

  it("writes a non-synthetic customer and credentials inside a tenant transaction", async () => {
    const result = await createCustomerIdentity(
      {
        kind: "BANKING",
        mode: "POSTGRES",
        sessionId: "session-1",
        tenantId: "tenant-1",
        tenantCode: "BANK",
        tenantName: "Bank",
        userId: "employee-1",
        platformUserId: null,
        userType: "EMPLOYEE",
        displayName: "Employee",
        email: "employee@example.invalid",
        portal: "BRANCH",
        roleCodes: ["CustomerServiceOfficer"],
        expiresAt: new Date(),
      },
      {
        fullName: "Customer One",
        email: "customer@example.invalid",
        mobile: "9000000000",
        branchId: "branch-1",
        customerType: "INDIVIDUAL",
        password: "A-long-test-password",
      },
    );

    const insert = clientQueryMock.mock.calls.find(([sql]) => String(sql).includes("INSERT INTO banking.customers"));
    expect(insert).toBeDefined();
    expect(String(insert?.[0])).toContain("is_synthetic, email, mobile");
    expect(String(insert?.[0])).toContain("'KYC_PENDING',$7,false");
    expect(insert?.[1]).toContain("branch-server-1");
    expect(insert?.[1]).not.toContain("branch-1");
    expect(insert?.[1]).toContain("customer@example.invalid");
    expect(insert?.[1]).toContain("9000000000");
    expect(result.customer).toMatchObject({ customerNo: "CUST-1", status: "KYC_PENDING" });
    expect(withTenantMock).toHaveBeenCalledOnce();
  });
});
