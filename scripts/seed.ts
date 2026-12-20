import { config } from "dotenv";
import pg from "pg";
import { PERMISSION_CATALOG, ROLE_TEMPLATES } from "../lib/rbac/permissions";
import { hashPassword } from "../lib/auth/password";

config({ path: ".env.local" });
config({ path: ".env" });

const connectionString = process.env.DATABASE_URL;
if (!connectionString) throw new Error("DATABASE_URL is required. Run `npm run db:setup` first.");
const platformPassword = process.env.SEED_PLATFORM_PASSWORD;
const userPassword = process.env.SEED_USER_PASSWORD;
if (!platformPassword || platformPassword.length < 12 || !userPassword || userPassword.length < 12) {
  throw new Error("SEED_PLATFORM_PASSWORD and SEED_USER_PASSWORD must be set to values of at least 12 characters.");
}

const DEPARTMENTS = [
  "Top Management & Leadership",
  "Branch Management",
  "Customer Service & Front Office",
  "Cash & Transaction Operations",
  "Loans & Credit Department",
  "Accounts, Finance & Audit",
  "Compliance, Risk & Legal",
  "IT & Technology Department",
  "Sales & Marketing",
  "Trade Finance & International Banking",
  "HR & Administration",
  "Security & Physical Operations",
  "Specialized Banking Roles",
];

const DESIGNATIONS: Array<[number, string, number]> = [
  [0, "Chief Executive Officer (CEO)", 5], [0, "Managing Director (MD)", 5], [0, "Executive Director (ED)", 5],
  [0, "Chief Financial Officer (CFO)", 5], [0, "Chief Operating Officer (COO)", 5], [0, "Chief Technology Officer (CTO)", 5],
  [0, "Chief Risk Officer (CRO)", 5], [0, "Chief Compliance Officer (CCO)", 5], [0, "Board of Directors", 5],
  [0, "General Manager (GM)", 4], [0, "Deputy General Manager (DGM)", 4], [0, "Assistant General Manager (AGM)", 4],
  [1, "Branch Manager", 3], [1, "Assistant Branch Manager", 3], [1, "Operations Manager", 3],
  [1, "Service Manager", 3], [1, "Relationship Manager (RM)", 2], [1, "Branch Head", 3],
  [2, "Customer Service Officer (CSO)", 2], [2, "Customer Service Representative (CSR)", 1],
  [2, "Teller / Bank Teller", 1], [2, "Cash Officer", 2], [2, "Personal Banker", 2],
  [2, "Front Desk Executive", 1], [2, "Account Opening Officer", 2], [2, "Customer Relationship Executive (CRE)", 2],
  [3, "Cashier", 1], [3, "Head Cashier", 2], [3, "Vault Custodian", 2], [3, "Transaction Processing Officer", 2],
  [3, "Clearing Officer", 2], [3, "Payment Processing Officer", 2], [3, "Remittance Officer", 2],
  [4, "Loan Officer", 2], [4, "Credit Officer", 2], [4, "Credit Analyst", 2], [4, "Loan Processing Officer", 2],
  [4, "Loan Documentation Officer", 2], [4, "Credit Manager", 3], [4, "Recovery Officer", 2],
  [4, "Collections Officer", 2], [4, "Underwriting Officer", 2], [4, "Mortgage Loan Officer", 2],
  [5, "Accountant", 2], [5, "Senior Accountant", 3], [5, "Accounts Officer", 2], [5, "Financial Analyst", 2],
  [5, "Internal Auditor", 3], [5, "External Auditor", 3], [5, "Treasury Officer", 3],
  [5, "Reconciliation Officer", 2], [5, "Tax Officer", 2],
  [6, "Compliance Officer", 3], [6, "Risk Analyst", 2], [6, "Risk Manager", 3],
  [6, "Anti-Money Laundering (AML) Officer", 3], [6, "KYC Officer", 2], [6, "Fraud Investigation Officer", 3],
  [6, "Legal Advisor", 3], [6, "Legal Officer", 2], [6, "Vigilance Officer", 3],
  [7, "IT Manager", 3], [7, "IT Support Engineer", 1], [7, "System Administrator", 2],
  [7, "Network Administrator", 2], [7, "Database Administrator (DBA)", 3], [7, "Cybersecurity Analyst", 3],
  [7, "Information Security Officer", 4], [7, "Software Developer", 2],
  [7, "Core Banking System Administrator", 3], [7, "Digital Banking Manager", 3],
  [8, "Sales Officer", 1], [8, "Marketing Manager", 3], [8, "Business Development Officer (BDO)", 2],
  [8, "Relationship Officer", 2], [8, "Wealth Manager", 3], [8, "Investment Advisor", 2], [8, "Insurance Officer", 2],
  [9, "Trade Finance Officer", 2], [9, "Foreign Exchange Officer", 2], [9, "Forex Dealer", 2],
  [9, "International Banking Officer", 2], [9, "Letter of Credit (LC) Officer", 2],
  [9, "Documentary Collection Officer", 2],
  [10, "HR Manager", 3], [10, "HR Officer", 2], [10, "Recruitment Officer", 2],
  [10, "Training & Development Officer", 2], [10, "Payroll Officer", 2], [10, "Administrative Officer", 2],
  [10, "Office Administrator", 1],
  [11, "Security Officer", 2], [11, "Security Guard", 1], [11, "ATM Officer", 2], [11, "ATM Custodian", 2],
  [12, "Priority Banking Manager", 3], [12, "Corporate Banking Manager", 3], [12, "Retail Banking Manager", 3],
  [12, "Investment Banking Analyst", 2], [12, "Private Banker", 3], [12, "NRI Banking Officer", 2],
  [12, "Treasury Manager", 4], [12, "Asset Manager", 3], [12, "Liability Manager", 3], [12, "Branch Credit Head", 3],
];

const PLATFORM_PERMISSIONS = Object.keys(PERMISSION_CATALOG).filter(
  (code) => code.startsWith("platform.") || code === "portal.platform.access" || code === "audit.read",
);

async function seedPlatform(client: pg.Client, passwordHash: string) {
  for (const [code, name] of [
    ["PlatformSuperAdmin", "Platform Super Admin"],
    ["PlatformOps", "Platform Operations"],
    ["PlatformSupport", "Platform Support (restricted)"],
  ] as const) {
    await client.query(
      `INSERT INTO platform.platform_roles (role_code, name) VALUES ($1,$2) ON CONFLICT (role_code) DO NOTHING`,
      [code, name],
    );
  }
  const rolePermissions: Record<string, string[]> = {
    PlatformSuperAdmin: PLATFORM_PERMISSIONS,
    PlatformOps: PLATFORM_PERMISSIONS.filter((code) => code !== "platform.user.manage"),
    PlatformSupport: ["portal.platform.access", "platform.tenant.read", "platform.health.read"],
  };
  for (const [role, permissions] of Object.entries(rolePermissions)) {
    for (const permission of permissions) {
      await client.query(
        `INSERT INTO platform.platform_role_permissions (role_code, permission_code) VALUES ($1,$2)
         ON CONFLICT DO NOTHING`,
        [role, permission],
      );
    }
  }
  const user = await client.query<{ platform_user_id: string }>(
    `INSERT INTO platform.platform_users (email, display_name, status)
     VALUES ('admin@synthetic.example.invalid','SYNTHETIC Platform Admin','ACTIVE')
     ON CONFLICT (email) DO UPDATE SET display_name = EXCLUDED.display_name
     RETURNING platform_user_id`,
  );
  await client.query(
    `INSERT INTO platform.platform_credentials (platform_user_id, password_hash)
     VALUES ($1,$2)
     ON CONFLICT (platform_user_id) DO UPDATE SET password_hash = EXCLUDED.password_hash, updated_at = now()`,
    [user.rows[0].platform_user_id, passwordHash],
  );
  await client.query(
    `INSERT INTO platform.platform_user_roles (platform_user_id, role_code) VALUES ($1,'PlatformSuperAdmin')
     ON CONFLICT DO NOTHING`,
    [user.rows[0].platform_user_id],
  );
}

async function seedTenant(client: pg.Client, tenantId: string, passwordHash: string) {
  await client.query("SELECT set_config('app.tenant_id', $1, true)", [tenantId]);

  for (const [code, description] of Object.entries(PERMISSION_CATALOG)) {
    await client.query(
      `INSERT INTO banking.permissions (permission_code, description) VALUES ($1,$2) ON CONFLICT DO NOTHING`,
      [code, description],
    );
  }
  for (const [code, template] of Object.entries(ROLE_TEMPLATES)) {
    if (template.scope === "PLATFORM") continue;
    await client.query(
      `INSERT INTO banking.roles (tenant_id, code, name, scope, active) VALUES ($1,$2,$3,$4,true)
       ON CONFLICT (tenant_id, code) DO UPDATE SET name = EXCLUDED.name, scope = EXCLUDED.scope`,
      [tenantId, code, template.name, template.scope],
    );
    const role = await client.query<{ role_id: string }>(
      `SELECT role_id FROM banking.roles WHERE tenant_id = $1 AND code = $2`, [tenantId, code],
    );
    for (const permission of template.permissions) {
      await client.query(
        `INSERT INTO banking.role_permissions (tenant_id, role_id, permission_code) VALUES ($1,$2,$3)
         ON CONFLICT DO NOTHING`,
        [tenantId, role.rows[0].role_id, permission],
      );
    }
  }

  const departmentIds: string[] = [];
  for (const name of DEPARTMENTS) {
    const result = await client.query<{ department_id: string }>(
      `INSERT INTO banking.departments (tenant_id, name) VALUES ($1,$2)
       ON CONFLICT (tenant_id, name) DO UPDATE SET active = true RETURNING department_id`,
      [tenantId, name],
    );
    departmentIds.push(result.rows[0].department_id);
  }
  for (const [departmentIndex, title, level] of DESIGNATIONS) {
    await client.query(
      `INSERT INTO banking.designations (tenant_id, department_id, title, level)
       VALUES ($1,$2,$3,$4) ON CONFLICT (tenant_id, department_id, title) DO UPDATE SET level = EXCLUDED.level`,
      [tenantId, departmentIds[departmentIndex], title, level],
    );
  }

  const prefix = tenantId.slice(0, 6).toUpperCase();
  // IFSC values here are deliberately non-real placeholders for synthetic development data.
  const branches: Array<{ code: string; name: string; ifsc: string }> = [
    { code: "HO", name: "SYNTHETIC Head Office", ifsc: `${prefix}0001` },
    { code: "B001", name: "SYNTHETIC City Branch", ifsc: `${prefix}0002` },
  ];
  const branchIds: Record<string, string> = {};
  for (const branch of branches) {
    const result = await client.query<{ branch_id: string }>(
      `INSERT INTO banking.branches (tenant_id, branch_code, ifsc, name, city, status)
       VALUES ($1,$2,$3,$4,'Mumbai','ACTIVE')
       ON CONFLICT (tenant_id, branch_code) DO UPDATE SET name = EXCLUDED.name
       RETURNING branch_id`,
      [tenantId, branch.code, branch.ifsc.slice(0, 11), branch.name],
    );
    branchIds[branch.code] = result.rows[0].branch_id;
  }

  async function createUser(input: {
    email: string;
    displayName: string;
    userType: "EMPLOYEE" | "CUSTOMER";
    role: string;
    branchCode: string;
    employeeNo?: string;
    designation?: string;
    customerNo?: string;
    customerName?: string;
  }) {
    const user = await client.query<{ user_id: string }>(
      `INSERT INTO banking.users (tenant_id, user_type, email, display_name, status)
       VALUES ($1,$2,$3,$4,'ACTIVE')
       ON CONFLICT (tenant_id, email) DO UPDATE SET display_name = EXCLUDED.display_name
       RETURNING user_id`,
      [tenantId, input.userType, input.email, input.displayName],
    );
    const userId = user.rows[0].user_id;
    await client.query(
      `INSERT INTO banking.credentials (tenant_id, user_id, password_hash) VALUES ($1,$2,$3)
       ON CONFLICT (user_id) DO UPDATE SET password_hash = EXCLUDED.password_hash, updated_at = now()`,
      [tenantId, userId, passwordHash],
    );
    const role = await client.query<{ role_id: string }>(
      `SELECT role_id FROM banking.roles WHERE tenant_id = $1 AND code = $2`, [tenantId, input.role],
    );
    await client.query(
      `INSERT INTO banking.user_roles (tenant_id, user_id, role_id, branch_id) VALUES ($1,$2,$3,$4)
       ON CONFLICT (tenant_id, user_id, role_id) DO UPDATE SET branch_id = EXCLUDED.branch_id`,
      [tenantId, userId, role.rows[0].role_id, branchIds[input.branchCode]],
    );
    if (input.userType === "EMPLOYEE") {
      const designation = await client.query<{ designation_id: string }>(
        `SELECT designation_id FROM banking.designations WHERE tenant_id = $1 AND title = $2 LIMIT 1`,
        [tenantId, input.designation ?? "Customer Service Officer (CSO)"],
      );
      await client.query(
        `INSERT INTO banking.employees
           (tenant_id, employee_no, user_id, branch_id, department_id, designation_id, status, signature_serial_no)
         VALUES ($1,$2,$3,$4,$5,$6,'ACTIVE','SYNTHETIC-SIG-NA')
         ON CONFLICT (tenant_id, employee_no) DO UPDATE SET branch_id = EXCLUDED.branch_id`,
        [tenantId, input.employeeNo, userId, branchIds[input.branchCode], departmentIds[2], designation.rows[0]?.designation_id ?? null],
      );
    } else {
      await client.query(
        `INSERT INTO banking.customers
           (tenant_id, customer_no, user_id, primary_branch_id, customer_type, full_name, status, is_synthetic)
         VALUES ($1,$2,$3,$4,'INDIVIDUAL',$5,'KYC_PENDING',true)
         ON CONFLICT (tenant_id, customer_no) DO UPDATE SET full_name = EXCLUDED.full_name`,
        [tenantId, input.customerNo, userId, branchIds[input.branchCode], input.customerName],
      );
    }
    return userId;
  }

  await createUser({
    email: `ho.admin.${tenantId.slice(0, 4)}@synthetic.example.invalid`,
    displayName: "SYNTHETIC Head Office Admin",
    userType: "EMPLOYEE",
    role: "HOBankAdmin",
    branchCode: "HO",
    employeeNo: `${prefix}-EMP-001`,
    designation: "General Manager (GM)",
  });
  await createUser({
    email: `branch.manager.${tenantId.slice(0, 4)}@synthetic.example.invalid`,
    displayName: "SYNTHETIC Branch Manager",
    userType: "EMPLOYEE",
    role: "BranchManager",
    branchCode: "B001",
    employeeNo: `${prefix}-EMP-002`,
    designation: "Branch Manager",
  });
  await createUser({
    email: `teller.${tenantId.slice(0, 4)}@synthetic.example.invalid`,
    displayName: "SYNTHETIC Teller",
    userType: "EMPLOYEE",
    role: "Teller",
    branchCode: "B001",
    employeeNo: `${prefix}-EMP-003`,
    designation: "Teller / Bank Teller",
  });
  await createUser({
    email: `customer.${tenantId.slice(0, 4)}@synthetic.example.invalid`,
    displayName: "SYNTHETIC Customer One",
    userType: "CUSTOMER",
    role: "RetailCustomer",
    branchCode: "B001",
    customerNo: `${prefix}-CUST-001`,
    customerName: "SYNTHETIC Customer One",
  });

  await client.query(
    `INSERT INTO banking.audit_events (tenant_id, actor_type, action, entity_type, payload_json)
     VALUES ($1,'SYSTEM','SEED.SYNTHETIC_DATA_LOADED','TENANT',$2::jsonb)`,
    [tenantId, JSON.stringify({ warning: "SYNTHETIC DEVELOPMENT DATA — NOT REAL BANK DATA" })],
  );
}

async function main() {
  const client = new pg.Client({ connectionString });
  await client.connect();
  try {
    const platformHash = await hashPassword(platformPassword!);
    const tenantHash = await hashPassword(userPassword!);
    await client.query("BEGIN");
    await seedPlatform(client, platformHash);
    for (const [code, legalName, displayName] of [
      ["SYNTHA", "Synthetic Bank A (Development)", "Synthetic Bank A"],
      ["SYNTHB", "Synthetic Bank B (Development)", "Synthetic Bank B"],
    ] as const) {
      const tenant = await client.query<{ tenant_id: string }>(
        `INSERT INTO platform.tenants (tenant_code, legal_name, display_name, status, branding_json)
         VALUES ($1,$2,$3,'ACTIVE',$4::jsonb)
         ON CONFLICT (tenant_code) DO UPDATE SET status = 'ACTIVE'
         RETURNING tenant_id`,
        [code, legalName, displayName, JSON.stringify({
          synthetic: true,
          warning: "SYNTHETIC DEVELOPMENT DATA — NOT REAL BANK DATA",
        })],
      );
      await client.query(
        `INSERT INTO platform.tenant_domains (tenant_id, hostname, app_type, is_primary)
         VALUES ($1,$2,'HEAD_OFFICE',true) ON CONFLICT (hostname, app_type) DO NOTHING`,
        [tenant.rows[0].tenant_id, `${code.toLowerCase()}.synthetic.local`],
      );
      await seedTenant(client, tenant.rows[0].tenant_id, tenantHash);
    }
    await client.query("COMMIT");
    console.log("Synthetic seed complete: 2 tenants, platform admin, employees, customers and RBAC templates.");
    console.log("Sign-in credentials are the values supplied via SEED_* environment variables.");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    await client.end();
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
