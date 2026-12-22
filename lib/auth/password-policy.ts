import { z } from "zod";
import { getEnv } from "@/lib/env";

/** 
 * Applied when an identity is created or a password is reset; 
 * login accepts existing legacy hashes. 
 * Returns detailed feedback about each criterion. 
 */

/** Individual criterion result */
export interface PasswordPolicyResult {
  /** True if the criterion is met */
  met: boolean;
  /** Error message if not met, empty string if met */
  message: string;
}

/** 
 * Evaluates all password policy criteria. 
 * Applied when an identity is created or a password is reset. 
 * Login accepts existing legacy hashes. 
 */
export function passwordPolicyResult(value: string): PasswordPolicyResult[] {
  const { PASSWORD_MIN_LENGTH } = getEnv();
  const minLength = value.length >= PASSWORD_MIN_LENGTH;
  const maxLength = value.length <= 200;
  const hasLowercase = /[a-z]/.test(value);
  const hasUppercase = /[A-Z]/.test(value);
  const hasDigit = /[0-9]/.test(value);
  const hasSymbol = /[^A-Za-z0-9]/.test(value);

  return [
    { met: minLength, message: `Password must be at least ${PASSWORD_MIN_LENGTH} characters.` },
    { met: maxLength, message: "Password must be at most 200 characters." },
    { met: hasLowercase, message: "Password must include a lowercase letter." },
    { met: hasUppercase, message: "Password must include an uppercase letter." },
    { met: hasDigit, message: "Password must include a digit." },
    { met: hasSymbol, message: "Password must include a symbol." },
  ];
}

/** 
 * Gets only the error messages for criteria not met. 
 * Returns null if all criteria are met. 
 */
export function passwordPolicyError(value: string): string | null {
  return passwordPolicyResult(value).filter(r => !r.met).map(r => r.message).join(" ");
}

/** 
 * Checks if the password is strong (all criteria met). 
 */
export function isStrongPassword(value: string): boolean {
  return passwordPolicyResult(value).every(r => r.met);
}

/** 
 * Gets the percentage of criteria met (0-100). 
 */
export function passwordPolicyProgress(value: string): number {
  return Math.round((passwordPolicyResult(value).filter(r => r.met).length / passwordPolicyResult(value).length) * 100);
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