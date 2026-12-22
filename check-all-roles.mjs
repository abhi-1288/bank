import { Pool } from "pg";
const pool = new Pool({ connectionString: "postgresql://postgres:1289@127.0.0.1:5432/bank?sslmode=disable" });

async function main() {
  const res = await pool.query(`SELECT code, name, scope FROM banking.roles ORDER BY code`);
  console.log("All roles:", res.rows);
  
  await pool.end();
}

main().catch(e => { console.error(e); process.exit(1); });
