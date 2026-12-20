import { randomBytes } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import pg from "pg";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const envPath = path.join(root, ".env.local");
dotenv.config({ path: envPath });

const adminUrl = process.env.POSTGRES_ADMIN_URL;
if (!adminUrl) {
  throw new Error("POSTGRES_ADMIN_URL is required (a local superuser connection string). See .env.example.");
}

const dbPassword = randomBytes(24).toString("base64url");
const authSecret = randomBytes(48).toString("hex");
const escapedPassword = dbPassword.replaceAll("'", "''");

const admin = new pg.Client({ connectionString: adminUrl });
await admin.connect();
try {
  const role = await admin.query("SELECT 1 FROM pg_roles WHERE rolname = 'bankapp'");
  if (role.rowCount) {
    await admin.query(`ALTER ROLE bankapp WITH LOGIN PASSWORD '${escapedPassword}'`);
  } else {
    await admin.query(`CREATE ROLE bankapp LOGIN PASSWORD '${escapedPassword}'`);
  }
  const database = await admin.query("SELECT 1 FROM pg_database WHERE datname = 'bankapp_dev'");
  if (database.rowCount) {
    await admin.query("ALTER DATABASE bankapp_dev OWNER TO bankapp");
  } else {
    await admin.query("CREATE DATABASE bankapp_dev OWNER bankapp");
  }
} finally {
  await admin.end();
}

let existing = "";
try {
  existing = await readFile(envPath, "utf8");
} catch {
  existing = "";
}
const adminUrlObject = new URL(adminUrl.replace(/^postgres(ql)?:/i, "http:"));
const host = adminUrlObject.hostname || "localhost";
const port = adminUrlObject.port || "5432";
const values = {
  DATABASE_URL: `postgresql://bankapp:${dbPassword}@${host}:${port}/bankapp_dev`,
  AUTH_SECRET: authSecret,
  APP_ENV: "development",
  NEXT_PUBLIC_APP_NAME: "BANK APP",
  NEXT_PUBLIC_DEFAULT_TENANT_CODE: "SYNTHA",
  SESSION_COOKIE_NAME: "bankapp_session",
};
const lines = existing.split(/\r?\n/).filter((line) => line && !line.startsWith("#"));
for (const [key, value] of Object.entries(values)) {
  const index = lines.findIndex((line) => line.startsWith(`${key}=`));
  const entry = `${key}=${value}`;
  if (index >= 0) lines[index] = entry;
  else lines.push(entry);
}
await writeFile(envPath, `${lines.join("\n")}\n`, { mode: 0o600 });
console.log("Local development database configured. Credentials written to .env.local (not printed).");
