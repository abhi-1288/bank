import { hash, verify } from "@node-rs/argon2";

/** Argon2id (library default algorithm), OWASP-aligned memory/tuning for local dev. */
export async function hashPassword(password: string): Promise<string> {
  return hash(password, { memoryCost: 19456, timeCost: 2, parallelism: 1 });
}

export async function verifyPassword(storedHash: string, password: string): Promise<boolean> {
  try {
    return await verify(storedHash, password);
  } catch {
    return false;
  }
}
