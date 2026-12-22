import { Pool } from "pg";
const pool = new Pool({ connectionString: "postgresql://postgres:1289@127.0.0.1:5432/bank?sslmode=disable" });

async function main() {
  const alex = await pool.query(`SELECT employee_id, user_id, full_name, role_id, branch_id, status, user_type FROM banking.employees WHERE employee_id = 'EMP-3C6991EF'`);
  const priya = await pool.query(`SELECT employee_id, user_id, full_name, role_id, branch_id, status, user_type FROM banking.employees WHERE employee_id = 'EMP-4A25EEE2'`);
  
  console.log("EMP-3C6991EF (Alex):", alex.rows[0]);
  console.log("EMP-4A25EEE2 (Priya):", priya.rows[0]);
  
  const alexCred = await pool.query(`SELECT * FROM banking.credentials WHERE user_id = $1`, [alex.rows[0].user_id]);
  const priyaCred = await pool.query(`SELECT * FROM banking.credentials WHERE user_id = $1`, [priya.rows[0].user_id]);
  
  console.log("Alex credentials:", alexCred.rows);
  console.log("Priya credentials:", priyaCred.rows);
  
  const alexUser = await pool.query(`SELECT * FROM banking.users WHERE user_id = $1`, [alex.rows[0].user_id]);
  const priyaUser = await pool.query(`SELECT * FROM banking.users WHERE user_id = $1`, [priya.rows[0].user_id]);
  
  console.log("Alex user:", alexUser.rows);
  console.log("Priya user:", priyaUser.rows);
  
  await pool.end();
}

main().catch(e => { console.error(e); process.exit(1); });