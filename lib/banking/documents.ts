import crypto from "node:crypto";

export const PAN_REGEX = /^[A-Z]{5}[0-9]{4}[A-Z]$/;

export const ALLOWED_DOCUMENT_TYPES = [
  "PAN_CARD",
  "AADHAAR_MASKED",
  "PASSPORT",
  "VOTER_ID",
  "DRIVING_LICENSE",
  "ADDRESS_PROOF",
  "CUSTOMER_PHOTO",
  "SIGNATURE_PHOTO",
  "INCOME_PROOF",
  "OTHER",
] as const;

export type CustomerDocumentType = (typeof ALLOWED_DOCUMENT_TYPES)[number];

export const ALLOWED_DOCUMENT_MIMES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
]);

export const MAX_DOCUMENT_BYTES = 5 * 1024 * 1024; // 5 MB

/** Masks an Indian PAN so only the last 4 characters are readable in UI/logs (e.g. XXXXX1234F). */
export function maskPan(pan: string): string {
  const clean = pan.trim().toUpperCase();
  if (clean.length !== 10) return "XXXXXXXXXX";
  return `XXXXX${clean.slice(5)}`;
}

/** One-way salted/tenant-scoped SHA-256 hash for PAN duplicate detection without storing plaintext PAN. */
export function hashPanForTenant(tenantId: string, pan: string): string {
  const normalized = pan.trim().toUpperCase();
  return crypto.createHash("sha256").update(`${tenantId}:PAN:${normalized}`).digest("hex");
}

/** Masks a generic document reference number (shows last 4 chars). */
export function maskDocumentRef(ref: string | null | undefined): string | null {
  if (!ref) return null;
  const clean = ref.trim();
  if (!clean) return null;
  if (clean.length <= 4) return clean;
  return `${"X".repeat(Math.min(8, clean.length - 4))}${clean.slice(-4)}`;
}

/** Verifies file header magic bytes match the declared MIME type to reject spoofed uploads. */
export function matchesMagicBytes(bytes: Uint8Array, mimeType: string): boolean {
  if (bytes.length < 4) return false;
  switch (mimeType) {
    case "image/jpeg":
      return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
    case "image/png":
      return (
        bytes.length >= 8 &&
        bytes[0] === 0x89 &&
        bytes[1] === 0x50 &&
        bytes[2] === 0x4e &&
        bytes[3] === 0x47
      );
    case "image/webp":
      return (
        bytes.length >= 12 &&
        bytes[0] === 0x52 &&
        bytes[1] === 0x49 &&
        bytes[2] === 0x46 &&
        bytes[3] === 0x46 &&
        bytes[8] === 0x57 &&
        bytes[9] === 0x45 &&
        bytes[10] === 0x42 &&
        bytes[11] === 0x50
      );
    case "application/pdf":
      return bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46;
    default:
      return false;
  }
}

export function safeExtensionForMime(mimeType: string): string {
  switch (mimeType) {
    case "image/jpeg":
      return "jpg";
    case "image/png":
      return "png";
    case "image/webp":
      return "webp";
    case "application/pdf":
      return "pdf";
    default:
      return "bin";
  }
}

export function validateDocumentUpload(input: {
  mimeType: string;
  sizeBytes: number;
  bytes: Uint8Array;
  documentType: string;
}): { ok: true; documentType: CustomerDocumentType } | { ok: false; message: string } {
  if (!ALLOWED_DOCUMENT_TYPES.includes(input.documentType as CustomerDocumentType)) {
    return { ok: false, message: "Unsupported KYC document type." };
  }
  if (!ALLOWED_DOCUMENT_MIMES.has(input.mimeType)) {
    return { ok: false, message: "Only JPEG, PNG, WebP images and PDF files are allowed." };
  }
  if (input.documentType === "CUSTOMER_PHOTO" || input.documentType === "SIGNATURE_PHOTO") {
    if (!input.mimeType.startsWith("image/")) {
      return { ok: false, message: "Customer photo and signature must be image files (JPEG, PNG, or WebP)." };
    }
  }
  if (input.sizeBytes <= 0 || input.sizeBytes > MAX_DOCUMENT_BYTES) {
    return { ok: false, message: "File size must be between 1 byte and 5 MB." };
  }
  if (!matchesMagicBytes(input.bytes, input.mimeType)) {
    return { ok: false, message: "File contents do not match the declared file type." };
  }
  return { ok: true, documentType: input.documentType as CustomerDocumentType };
}
