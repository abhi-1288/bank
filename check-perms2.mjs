import { Pool } from "pg";
const pool = new Pool({ connectionString: "postgresql://postgres:1289@127.0.0.1:5432/bank?sslmode=disable" });

async function main() {
  const res = await pool.query(`SELECT code, name, scope FROM banking.roles WHERE code = 'BankAdministrator'`);
  console.log("BankAdministrator role:", res.rows);
  
  const perms = await pool.query(`
    SELECT rp.permission_code
    FROM banking.role_permissions rp
    JOIN banking.roles r ON r.tenant_id = rp.tenant_id AND r.role_id = rp.role_id
    WHERE r.code = 'BankAdministrator'
  `);
  console.log("Permissions:", perms.rows);
  
  await pool.end();
}

main().catch(e => { console.error(e); process.exit(1); });
