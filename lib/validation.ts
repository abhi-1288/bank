import { z } from "zod";

export const portalSchema = z.enum(["HEAD_OFFICE", "BRANCH", "CUSTOMER", "PLATFORM"]);

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(254),
  password: z.string().min(8).max(200),
  portal: portalSchema,
  tenantCode: z.string().trim().toUpperCase().regex(/^[A-Z0-9]{2,16}$/).optional(),
});

export const tenantCreateSchema = z.object({
  tenantCode: z.string().trim().toUpperCase().regex(/^[A-Z0-9]{2,16}$/),
  legalName: z.string().trim().min(2).max(200),
  displayName: z.string().trim().min(2).max(120),
  defaultCurrency: z.string().trim().length(3).default("INR"),
  timezone: z.string().trim().min(3).max(64).default("Asia/Kolkata"),
});

export const signupSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(254),
  password: z.string().min(8).max(200),
  displayName: z.string().trim().min(2).max(120),
});

export const tenantStatusSchema = z.enum(["PROVISIONING", "ACTIVE", "SUSPENDED", "OFFBOARDING", "ARCHIVED"]);

export const queryListSchema = z.object({
  q: z.string().trim().max(120).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(25),
  cursor: z.string().trim().max(200).optional(),
});

export const uuidSchema = z.string().uuid();
