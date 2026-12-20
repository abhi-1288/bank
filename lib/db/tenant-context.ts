import { randomUUID } from "node:crypto";

export const SYSTEM_TENANT_ID = "00000000-0000-4000-8000-000000000001";

export function isValidUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

export function newId(): string {
  return randomUUID();
}
