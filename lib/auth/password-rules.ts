export interface PasswordPolicyResult {
  met: boolean;
  message: string;
}

export function getClientPasswordMinLength(): number {
  const raw = Number(process.env.NEXT_PUBLIC_PASSWORD_MIN_LENGTH);
  if (Number.isInteger(raw) && raw >= 8 && raw <= 128) return raw;
  return 10;
}

/**
 * Pure, browser-safe password policy evaluation with zero server or node:crypto imports.
 */
export function evaluatePasswordPolicy(
  value: string,
  minLength: number = getClientPasswordMinLength(),
): PasswordPolicyResult[] {
  return [
    { met: value.length >= minLength, message: `Password must be at least ${minLength} characters.` },
    { met: value.length <= 200, message: "Password must be at most 200 characters." },
    { met: /[a-z]/.test(value), message: "Password must include a lowercase letter." },
    { met: /[A-Z]/.test(value), message: "Password must include an uppercase letter." },
    { met: /[0-9]/.test(value), message: "Password must include a digit." },
    { met: /[^A-Za-z0-9]/.test(value), message: "Password must include a symbol." },
  ];
}

export function isStrongPasswordClient(value: string, minLength?: number): boolean {
  return evaluatePasswordPolicy(value, minLength).every((r) => r.met);
}

export function passwordPolicyProgressClient(value: string, minLength?: number): number {
  const results = evaluatePasswordPolicy(value, minLength);
  return Math.round((results.filter((r) => r.met).length / results.length) * 100);
}
