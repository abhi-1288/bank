import { Pool } from "pg";
const pool = new Pool({ connectionString: "postgresql://postgres:1289@127.0.0.1:5432/bank?sslmode=disable" });

async function main() {
  // Check sessions for both users
  const alexSessions = await pool.query(`SELECT * FROM banking.sessions WHERE user_id = 'cb095163-e914-4c4a-bff3-5958536ebe0f'`);
  console.log("Alex sessions:", alexSessions.rows);
  
  const priyaSessions = await pool.query(`SELECT * FROM banking.sessions WHERE user_id = '95f527a1-b937-4889-a596-9f1ff04b5131'`);
  console.log("Priya sessions:", priyaSessions.rows);
  
  // Check portal values
  const allSessions = await pool.query(`SELECT session_id, user_id, portal, revoked_at FROM banking.sessions WHERE user_id IN ('cb095163-e914-4c4a-bff3-5958536ebe0f', '95f527a1-b937-4889-a596-9f1ff04b5131')`);
  console.log("All relevant sessions:", allSessions.rows);
  
  await pool.end();
}

main().catch(e => { console.error(e); process.exit(1); });