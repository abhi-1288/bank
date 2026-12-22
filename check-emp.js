import { Pool } from "pg";
const pool = new Pool({ connectionString: "postgresql://postgres:1289@127.0.0.1:5432/bank?sslmode=disable" });

async function main() {
  const res = await pool.query(`SELECT employee_id, user_id, full_name, role_id, branch_id, status, role_code FROM banking.employees WHERE employee_id = 'EMP-3C6991EF'`);
  console.log("Employee:", res.rows);
  
  const roleRes = await pool.query(`SELECT code, name, scope FROM banking.roles WHERE code = $1`, ['RetailCustomer']);
  console.log("Role details:", roleRes.rows);
  
  await pool.end();
}

main().catch(e => { console.error(e); process.exit(1); });