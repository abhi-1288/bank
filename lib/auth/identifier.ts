export interface NormalizedIdentifier {
  value: string;
  kind: "email" | "mobile";
}

/**
 * Normalizes an email address or mobile number into a canonical lookup key.
 * Indian 12-digit numbers starting with 91 normalize to their 10-digit core
 * so `+91 9876543210` and `9876543210` resolve consistently.
 */
export function normalizeAuthIdentifier(raw: string): NormalizedIdentifier | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  if (trimmed.includes("@")) {
    const email = trimmed.toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return null;
    return { value: email, kind: "email" };
  }

  let digits = trimmed.replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) {
    digits = digits.slice(2);
  }
  if (digits.length < 10 || digits.length > 15) return null;
  return { value: digits, kind: "mobile" };
}
