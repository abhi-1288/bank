import { describe, expect, it } from "vitest";
import {
  hashPanForTenant,
  maskDocumentRef,
  maskPan,
  matchesMagicBytes,
  validateDocumentUpload,
} from "@/lib/banking/documents";
import {
  assertNotSelfApproval,
  hasPermission,
  isSelfApproval,
  permissionsForRoles,
} from "@/lib/rbac/permissions";
import {
  accountOpenRequestSchema,
  customerCreateSchema,
  serviceRequestCreateSchema,
} from "@/lib/validation";

describe("Branch customer onboarding validation", () => {
  const validCustomer = {
    fullName: "Aarav Kulkarni",
    email: "aarav.kulkarni@example.com",
    mobile: "9876543210",
    customerType: "INDIVIDUAL" as const,
    password: "StrongPassword#2026",
    dob: "1994-05-18",
    pan: "ABCDE1234F",
    residentialAddress: "14 MG Road, Camp",
    city: "Pune",
    state: "Maharashtra",
    pinCode: "411001",
    riskClass: "LOW" as const,
    nomineeName: "Meera Kulkarni",
    nomineeRelation: "Spouse",
    submitKycApproval: true,
  };

  it("accepts a complete customer registration payload", () => {
    const parsed = customerCreateSchema.safeParse(validCustomer);
    expect(parsed.success).toBe(true);
  });

  it("rejects malformed PAN and invalid DOB", () => {
    expect(customerCreateSchema.safeParse({ ...validCustomer, pan: "INVALID123" }).success).toBe(false);
    expect(customerCreateSchema.safeParse({ ...validCustomer, dob: "18-05-1994" }).success).toBe(false);
  });

  it("validates account opening request and enforces ₹500 (INR) minimum opening balance", () => {
    const productId = "11111111-1111-4111-8111-111111111111";
    const defaultParsed = accountOpenRequestSchema.safeParse({ productId });
    expect(defaultParsed.success).toBe(true);
    if (defaultParsed.success) {
      expect(defaultParsed.data.openingDepositRupees).toBe(500);
      expect(defaultParsed.data.currency).toBe("INR");
    }
    expect(accountOpenRequestSchema.safeParse({ productId, openingDepositRupees: 500 }).success).toBe(true);
    expect(accountOpenRequestSchema.safeParse({ productId, openingDepositRupees: 2500 }).success).toBe(true);
    expect(accountOpenRequestSchema.safeParse({ productId, openingDepositRupees: 499 }).success).toBe(false);
    expect(accountOpenRequestSchema.safeParse({ productId, openingDepositRupees: -100 }).success).toBe(false);
  });

  it("validates service request creation payload", () => {
    const customerId = "22222222-2222-4222-8222-222222222222";
    expect(
      serviceRequestCreateSchema.safeParse({
        customerId,
        category: "CHEQUE_BOOK",
        subject: "Request 25-leaf cheque book",
        description: "Customer requested a new multi-city cheque book for savings account.",
        priority: "NORMAL",
      }).success,
    ).toBe(true);
    expect(
      serviceRequestCreateSchema.safeParse({
        customerId,
        category: "INVALID_CATEGORY",
        subject: "x",
        description: "y",
      }).success,
    ).toBe(false);
  });
});

describe("PAN masking, hashing, and document upload security", () => {
  it("masks PAN without revealing the first five characters", () => {
    expect(maskPan("abcde1234f")).toBe("XXXXX1234F");
    expect(maskPan("SHORT")).toBe("XXXXXXXXXX");
  });

  it("hashes PAN deterministically per tenant and isolates across tenants", () => {
    const h1 = hashPanForTenant("tenant-a", "abcde1234f");
    const h2 = hashPanForTenant("tenant-a", "ABCDE1234F");
    const h3 = hashPanForTenant("tenant-b", "ABCDE1234F");
    expect(h1).toBe(h2);
    expect(h1).not.toBe(h3);
    expect(h1).not.toContain("ABCDE1234F");
  });

  it("masks document reference numbers keeping only the last 4 characters", () => {
    expect(maskDocumentRef("123456789012")).toBe("XXXXXXXX9012");
    expect(maskDocumentRef("  ")).toBeNull();
  });

  it("accepts valid magic bytes for JPEG, PNG, WebP, and PDF and rejects spoofed files", () => {
    const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
    const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    const webp = new Uint8Array([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50]);
    const pdf = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31]);
    const fakePdf = new Uint8Array([0x3c, 0x73, 0x63, 0x72, 0x69, 0x70, 0x74, 0x3e]);

    expect(matchesMagicBytes(jpeg, "image/jpeg")).toBe(true);
    expect(matchesMagicBytes(png, "image/png")).toBe(true);
    expect(matchesMagicBytes(webp, "image/webp")).toBe(true);
    expect(matchesMagicBytes(pdf, "application/pdf")).toBe(true);
    expect(matchesMagicBytes(fakePdf, "application/pdf")).toBe(false);

    expect(
      validateDocumentUpload({ mimeType: "application/pdf", sizeBytes: pdf.byteLength, bytes: pdf, documentType: "PAN_CARD" }).ok,
    ).toBe(true);
    expect(
      validateDocumentUpload({ mimeType: "application/pdf", sizeBytes: pdf.byteLength, bytes: pdf, documentType: "CUSTOMER_PHOTO" }).ok,
    ).toBe(false);
    expect(
      validateDocumentUpload({ mimeType: "image/png", sizeBytes: fakePdf.byteLength, bytes: fakePdf, documentType: "SIGNATURE_PHOTO" }).ok,
    ).toBe(false);
    expect(
      validateDocumentUpload({ mimeType: "image/jpeg", sizeBytes: 6 * 1024 * 1024, bytes: jpeg, documentType: "CUSTOMER_PHOTO" }).ok,
    ).toBe(false);
  });
});

describe("Branch RBAC and maker-checker enforcement", () => {
  it("grants CustomerServiceOfficer customer onboarding and account opening without KYC verify, approve, or cash", () => {
    const perms = permissionsForRoles(["CustomerServiceOfficer"]);
    expect(hasPermission(perms, "portal.branch.access")).toBe(true);
    expect(hasPermission(perms, "tenant.customer.read")).toBe(true);
    expect(hasPermission(perms, "tenant.customer.create")).toBe(true);
    expect(hasPermission(perms, "tenant.customer.update")).toBe(true);
    expect(hasPermission(perms, "tenant.account.create")).toBe(true);
    expect(hasPermission(perms, "tenant.customer.verify")).toBe(false);
    expect(hasPermission(perms, "tenant.account.approve")).toBe(false);
    expect(hasPermission(perms, "tenant.cash.manage")).toBe(false);
  });

  it("blocks Teller from creating customers, opening accounts, or verifying KYC", () => {
    const perms = permissionsForRoles(["Teller"]);
    expect(hasPermission(perms, "portal.branch.access")).toBe(true);
    expect(hasPermission(perms, "tenant.customer.read")).toBe(true);
    expect(hasPermission(perms, "tenant.cash.manage")).toBe(true);
    expect(hasPermission(perms, "tenant.customer.create")).toBe(false);
    expect(hasPermission(perms, "tenant.account.create")).toBe(false);
    expect(hasPermission(perms, "tenant.customer.verify")).toBe(false);
  });

  it("allows BranchManager to verify KYC and approve accounts", () => {
    const perms = permissionsForRoles(["BranchManager"]);
    expect(hasPermission(perms, "tenant.customer.verify")).toBe(true);
    expect(hasPermission(perms, "tenant.account.approve")).toBe(true);
  });

  it("blocks maker self-approval for KYC_VERIFY and ACCOUNT_OPEN and allows a separate checker", () => {
    expect(isSelfApproval("user-alex", "user-alex", "KYC_VERIFY")).toBe(true);
    expect(isSelfApproval("user-alex", "user-alex", "ACCOUNT_OPEN")).toBe(true);
    expect(isSelfApproval("user-manager", "user-alex", "KYC_VERIFY")).toBe(false);
    expect(isSelfApproval("user-manager", "user-alex", "ACCOUNT_OPEN")).toBe(false);

    expect(() => assertNotSelfApproval("user-alex", "user-alex", "KYC_VERIFY")).toThrow(/SELF_APPROVAL_DENIED/);
    expect(() => assertNotSelfApproval("user-alex", "user-alex", "ACCOUNT_OPEN")).toThrow(/SELF_APPROVAL_DENIED/);
    expect(() => assertNotSelfApproval("user-manager", "user-alex", "KYC_VERIFY")).not.toThrow();
  });
});
