import { Pool } from "pg";
const pool = new Pool({ connectionString: "postgresql://postgres:1289@127.0.0.1:5432/bank?sslmode=disable" });

async function checkRole(roleCode) {
  const res = await pool.query(`SELECT code, name, scope FROM banking.roles WHERE code = $1`, [roleCode]);
  console.log(`${roleCode} role:`, res.rows);
  
  const perms = await pool.query(`
    SELECT rp.permission_code
    FROM banking.role_permissions rp
    JOIN banking.roles r ON r.tenant_id = rp.tenant_id AND r.role_id = rp.role_id
    WHERE r.code = $1
  `, [roleCode]);
  console.log(`${roleCode} permissions:", perms.rows);
  console.log("---");
}

async function main() {
  await checkRole("BranchManager");
  await checkRole("CustomerServiceOfficer");
  await checkRole("Teller");
}

main().catch(e => { console.error(e); process.exit(1); });
