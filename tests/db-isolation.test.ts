import { config } from "dotenv";
import pg from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

config({ path: ".env.local" });
config({ path: ".env" });

const enabled = Boolean(process.env.RUN_DB_TESTS === "1" && process.env.DATABASE_URL);
const suffix = Math.random().toString(36).slice(2, 8).toUpperCase();

describe.skipIf(!enabled)("PostgreSQL tenant isolation (integration)", () => {
  let client: pg.Client;
  const tenantA = `ITA${suffix}`;
  const tenantB = `ITB${suffix}`;
  let idA = "";
  let idB = "";
  let userA = "";
  let userB = "";

  beforeAll(async () => {
    client = new pg.Client({ connectionString: process.env.DATABASE_URL });
    await client.connect();
    await client.query("BEGIN");
    for (const [code, name] of [[tenantA, "Isolation Test A"], [tenantB, "Isolation Test B"]] as const) {
      const result = await client.query<{ tenant_id: string }>(
        `INSERT INTO platform.tenants (tenant_code, legal_name, display_name, status)
         VALUES ($1,$2,$3,'ACTIVE') RETURNING tenant_id`,
        [code, name, name],
      );
      if (code === tenantA) idA = result.rows[0].tenant_id;
      else idB = result.rows[0].tenant_id;
    }
    const setTenant = (id: string) => client.query("SELECT set_config('app.tenant_id', $1, true)", [id]);

    await setTenant(idA);
    userA = (
      await client.query<{ user_id: string }>(
        `INSERT INTO banking.users (tenant_id, user_type, email, display_name) VALUES ($1,'EMPLOYEE',$2,'Isolation A') RETURNING user_id`,
        [idA, `a.${suffix}@synthetic.example.invalid`],
      )
    ).rows[0].user_id;
    await setTenant(idB);
    userB = (
      await client.query<{ user_id: string }>(
        `INSERT INTO banking.users (tenant_id, user_type, email, display_name) VALUES ($1,'CUSTOMER',$2,'Isolation B') RETURNING user_id`,
        [idB, `b.${suffix}@synthetic.example.invalid`],
      )
    ).rows[0].user_id;
  });

  afterAll(async () => {
    if (client) {
      await client.query("ROLLBACK");
      await client.end();
    }
  });

  it("forces RLS even for the table owner", async () => {
    const result = await client.query<{ relforcerowsecurity: boolean }>(
      `SELECT relforcerowsecurity FROM pg_class WHERE oid = 'banking.users'::regclass`,
    );
    expect(result.rows[0]?.relforcerowsecurity).toBe(true);
  });

  it("only exposes rows belonging to the active tenant", async () => {
    await client.query("SELECT set_config('app.tenant_id', $1, true)", [idA]);
    const visible = await client.query<{ user_id: string }>("SELECT user_id FROM banking.users");
    expect(visible.rows.map((row) => row.user_id)).toEqual([userA]);

    const crossTenant = await client.query("SELECT user_id FROM banking.users WHERE user_id = $1", [userB]);
    expect(crossTenant.rowCount).toBe(0);
  });

  it("rejects writing a row for a different tenant", async () => {
    await client.query("SELECT set_config('app.tenant_id', $1, true)", [idA]);
    await client.query("SAVEPOINT cross_tenant_write");
    try {
      await expect(
        client.query(
          `INSERT INTO banking.users (tenant_id, user_type, email, display_name) VALUES ($1,'EMPLOYEE',$2,'Cross tenant write')`,
          [idB, `cross.${suffix}@synthetic.example.invalid`],
        ),
      ).rejects.toThrow(/row-level security|new row violates/i);
    } finally {
      await client.query("ROLLBACK TO SAVEPOINT cross_tenant_write");
      await client.query("RELEASE SAVEPOINT cross_tenant_write");
    }
  });

  it("returns no tenant rows when no tenant context is set", async () => {
    await client.query("SELECT set_config('app.tenant_id', '', true)");
    const result = await client.query("SELECT user_id FROM banking.users");
    expect(result.rowCount).toBe(0);
  });
});
