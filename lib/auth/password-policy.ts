import { z } from "zod";
import { getEnv } from "@/lib/env";
import {
  evaluatePasswordPolicy,
  type PasswordPolicyResult,
} from "@/lib/auth/password-rules";

export type { PasswordPolicyResult };

/**
 * Evaluates all password policy criteria using server environment config.
 * Applied when an identity is created or a password is reset.
 * Login accepts existing legacy hashes.
 */
export function passwordPolicyResult(value: string): PasswordPolicyResult[] {
  const { PASSWORD_MIN_LENGTH } = getEnv();
  return evaluatePasswordPolicy(value, PASSWORD_MIN_LENGTH);
}

/**
 * Gets only the error messages for criteria not met.
 * Returns null if all criteria are met.
 */
export function passwordPolicyError(value: string): string | null {
  return passwordPolicyResult(value).filter((r) => !r.met).map((r) => r.message).join(" ");
}

/**
 * Checks if the password is strong (all criteria met).
 */
export function isStrongPassword(value: string): boolean {
  return passwordPolicyResult(value).every((r) => r.met);
}

/**
 * Gets the percentage of criteria met (0-100).
 */
export function passwordPolicyProgress(value: string): number {
  const results = passwordPolicyResult(value);
  return Math.round((results.filter((r) => r.met).length / results.length) * 100);
}

/** 
 * Zod schema that uses the detailed password policy. 
 */
export const createPasswordSchema = z.string().superRefine((value, ctx) => {
  const errors = passwordPolicyError(value);
  if (errors) {
    ctx.addIssue({ code: "custom", message: errors });
  }
});