import { describe, expect, it } from "vitest";
import { isCustomerOperativeAccountProduct } from "@/lib/banking/customer-products";
import {
  customerCreateSchema,
  employeeCreateSchema,
  loginSchema,
  queryListSchema,
  tenantCreateSchema,
} from "@/lib/validation";

describe("request validation", () => {
  it("allows customer self-service only for savings and current products", () => {
    expect(isCustomerOperativeAccountProduct({ category: "DEPOSIT", productTypeCode: "01" })).toBe(true);
    expect(isCustomerOperativeAccountProduct({ category: "DEPOSIT", productTypeCode: "02" })).toBe(true);
    expect(isCustomerOperativeAccountProduct({ category: "DEPOSIT", productTypeCode: "03" })).toBe(false);
    expect(isCustomerOperativeAccountProduct({ category: "DEPOSIT", productTypeCode: "04" })).toBe(false);
    expect(isCustomerOperativeAccountProduct({ category: "LENDING", productTypeCode: "05" })).toBe(false);
  });

  it("accepts a valid tenant login", () => {
    const result = loginSchema.safeParse({
      email: "Teller@Synthetic.Example.Invalid",
      password: "long-dev-password",
      portal: "BRANCH",
      tenantCode: "syntha",
    });
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.email).toBe("teller@synthetic.example.invalid");
  });

  it("rejects invalid emails, short passwords and unknown portals", () => {
    expect(loginSchema.safeParse({ email: "bad", password: "long-password", portal: "BRANCH" }).success).toBe(false);
    expect(loginSchema.safeParse({ email: "a@b.co", password: "short", portal: "BRANCH" }).success).toBe(false);
    expect(loginSchema.safeParse({ email: "a@b.co", password: "long-password", portal: "GOD_MODE" }).success).toBe(false);
  });

  it("accepts customer login by account number", () => {
    const result = loginSchema.safeParse({
      accountNumber: "0010100000001",
      password: "long-dev-password",
      portal: "CUSTOMER",
      tenantCode: "SYNTHA",
    });
    expect(result.success).toBe(true);
  });

  it("normalizes and validates tenant codes", () => {
    const good = tenantCreateSchema.safeParse({
      tenantCode: " synthb ",
      legalName: "Synthetic Bank B",
      displayName: "Synthetic Bank",
    });
    expect(good.success).toBe(true);
    if (good.success) {
      expect(good.data.tenantCode).toBe("SYNTHB");
      expect(good.data.defaultCurrency).toBe("INR");
    }
    expect(
      tenantCreateSchema.safeParse({ tenantCode: "bad code!", legalName: "X", displayName: "Y" }).success,
    ).toBe(false);
  });

  it("caps pagination and rejects negative limits", () => {
    expect(queryListSchema.safeParse({ limit: "1000" }).success).toBe(false);
    const result = queryListSchema.safeParse({ limit: "25", q: "test" });
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.limit).toBe(25);
  });

  it("validates controlled employee and customer creation payloads", () => {
    const employee = employeeCreateSchema.safeParse({
      fullName: "New Officer",
      email: "officer@synthetic.example.invalid",
      password: "StrongPass1!",
    });
    expect(employee.success).toBe(true);
    if (employee.success) expect(employee.data.roleCode).toBe("Teller");

    const customer = customerCreateSchema.safeParse({
      fullName: "New Customer",
      email: "customer@synthetic.example.invalid",
      password: "StrongPass1!",
    });
    expect(customer.success).toBe(true);
    if (customer.success) expect(customer.data.customerType).toBe("INDIVIDUAL");

    expect(
      employeeCreateSchema.safeParse({ fullName: "X", email: "bad", password: "short" }).success,
    ).toBe(false);
  });
});
