import { Pool } from "pg";
const pool = new Pool({ connectionString: "postgresql://postgres:1289@127.0.0.1:5432/bank?sslmode=disable" });

async function main() {
  // Check Alex's roles
  const alexRoles = await pool.query(`SELECT * FROM banking.user_roles WHERE user_id = 'cb095163-e914-4c4a-bff3-5958536ebe0f'`);
  console.log("Alex user_roles:", alexRoles.rows);
  
  // Check Priya's roles
  const priyaRoles = await pool.query(`SELECT * FROM banking.user_roles WHERE user_id = '95f527a1-b937-4889-a596-9f1ff04b5131'`);
  console.log("Priya user_roles:", priyaRoles.rows);
  
  // Check role details
  const roleCodes = [...new Set([...alexRoles.rows.map(r => r.role_id), ...priyaRoles.rows.map(r => r.role_id)])];
  console.log("Unique role IDs:", roleCodes);
  
  for (const roleId of roleCodes) {
    const role = await pool.query(`SELECT code, name, scope FROM banking.roles WHERE role_id = $1`, [roleId]);
    console.log(`Role ID ${roleId}:`, role.rows);
  }
  
  await pool.end();
}

main().catch(e => { console.error(e); process.exit(1); });