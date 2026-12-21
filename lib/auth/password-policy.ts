import { z } from "zod";
import { getEnv } from "@/lib/env";

/** Applied when an identity is created or a password is reset; login accepts existing legacy hashes. */
export function passwordPolicyError(value: string): string | null {
  const { PASSWORD_MIN_LENGTH } = getEnv();
  if (value.length < PASSWORD_MIN_LENGTH) return `Password must be at least ${PASSWORD_MIN_LENGTH} characters.`;
  if (value.length > 200) return "Password must be at most 200 characters.";
  if (!/[a-z]/.test(value)) return "Password must include a lowercase letter.";
  if (!/[A-Z]/.test(value)) return "Password must include an uppercase letter.";
  if (!/[0-9]/.test(value)) return "Password must include a digit.";
  if (!/[^A-Za-z0-9]/.test(value)) return "Password must include a symbol.";
  return null;
}

export function isStrongPassword(value: string): boolean {
  return passwordPolicyError(value) === null;
}

export const createPasswordSchema = z.string().superRefine((value, ctx) => {
  const error = passwordPolicyError(value);
  if (error) ctx.addIssue({ code: "custom", message: error });
});
