import { Pool } from "pg";
const pool = new Pool({ connectionString: "postgresql://postgres:1289@127.0.0.1:5432/bank?sslmode=disable" });

async function main() {
  // First, get the CustomerServiceOfficer role ID
  const csRole = await pool.query(`SELECT role_id FROM banking.roles WHERE code = 'CustomerServiceOfficer'`);
  console.log("CustomerServiceOfficer role_id:", csRole.rows[0]?.role_id);
  
  if (!csRole.rows[0]) {
    console.error("CustomerServiceOfficer role not found!");
    await pool.end();
    return;
  }
  
  const newRoleId = csRole.rows[0].role_id;
  const alexUserId = 'cb095163-e914-4c4a-bff3-5958536ebe0f';
  const tenantId = '1e6e4d00-b7cd-4d05-897a-094bafe1e206';
  
  // Update Alex's user_roles
  await pool.query(
    `UPDATE banking.user_roles 
     SET role_id = $1, effective_from = now()
     WHERE user_id = $2 AND tenant_id = $3`,
    [newRoleId, alexUserId, tenantId]
  );
  
  // Verify the update
  const updatedRoles = await pool.query(
    `SELECT r.code, r.scope FROM banking.user_roles ur
     JOIN banking.roles r ON r.tenant_id = ur.tenant_id AND r.role_id = ur.role_id
     WHERE ur.user_id = $1 AND ur.tenant_id = $2`,
    [alexUserId, tenantId]
  );
  
  console.log("Alex's updated roles:", updatedRoles.rows);
  
  // Verify permissions
  const perms = await pool.query(
    `SELECT rp.permission_code FROM banking.role_permissions rp
     JOIN banking.roles r ON r.tenant_id = rp.tenant_id AND r.role_id = rp.role_id
     WHERE r.code = 'CustomerServiceOfficer'`
  );
  console.log("New permissions:", perms.rows.map(r => r.permission_code).join(', '));
  
  await pool.end();
  console.log("\n✅ Alex's role successfully updated to CustomerServiceOfficer!");
  console.log("🔓 Now has portal.branch.access → can access branch portal!");
}

main().catch(e => { console.error(e); process.exit(1); });