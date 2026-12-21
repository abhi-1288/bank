import "server-only";
import type { PoolClient } from "pg";
import { hashPassword } from "@/lib/auth/password";
import type { Session } from "@/lib/auth/session";
import {
  createCustomerOnboarding,
  createEmployee,
  getStore,
} from "@/lib/bank-engine/store";
import { withTenant } from "@/lib/db/pool";
import { newId } from "@/lib/utils";

export class IdentityCreateError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

export interface EmployeeCreateInput {
  fullName: string;
  email: string;
  mobile?: string;
  employeeNo?: string;
  branchId?: string;
  department?: string;
  designation?: string;
  roleCode: string;
  password: string;
  actorName?: string;
  tenantId?: string;
}

export interface CustomerCreateInput {
  fullName: string;
  email: string;
  mobile?: string;
  customerNo?: string;
  branchId?: string;
  customerType: "INDIVIDUAL" | "BUSINESS" | "JOINT" | "MINOR";
  password: string;
}

function requireTenant(session: Session): string {
  if (session.kind !== "BANKING" || !session.tenantId) {
    throw new IdentityCreateError(403, "TENANT_CONTEXT_REQUIRED", "A bank tenant session is required.");
  }
  return session.tenantId;
}

function actor(session: Session) {
  return { actorId: session.userId ?? session.sessionId, actorName: session.displayName };
}

function shortCode(prefix: string): string {
  return `${prefix}-${newId().slice(0, 8).toUpperCase()}`;
}

export async function resolveLookup(
  client: PoolClient,
  tenantId: string,
  table: "departments" | "designations",
  column: "name" | "title",
  value: string | undefined,
): Promise<string | null> {
  if (!value) return null;
  const result = await client.query<{ id: string }>(
    `SELECT ${column === "name" ? "department_id" : "designation_id"} AS id
       FROM banking.${table}
      WHERE tenant_id = $1 AND ${column} = $2 LIMIT 1`,
    [tenantId, value],
  );
  return result.rows[0]?.id ?? null;
}

export async function createEmployeeIdentity(session: Session, input: EmployeeCreateInput) {
  const tenantId = requireTenant(session);
  const branchId = input.branchId ?? session.branchId ?? undefined;
  const { actorId, actorName } = actor(session);

  if (session.mode === "SANDBOX") {
    const store = getStore();
    const branch =
      store.branches.find((b) => b.id === branchId && b.bankId === tenantId) ??
      store.branches.find((b) => b.bankId === tenantId);
    if (!branch) {
      throw new IdentityCreateError(400, "BRANCH_REQUIRED", "Create a branch before creating employees.");
    }
    const employee = createEmployee({
      bankId: tenantId,
      employeeNo: input.employeeNo ?? shortCode("EMP"),
      fullName: input.fullName,
      email: input.email,
      mobile: input.mobile ?? "",
      department: input.department ?? "Operations",
      designation: input.designation ?? "Officer",
      roleCode: input.roleCode,
      branchId: branch.id,
      password: input.password,
      actorId,
      actorName,
    });
    return { employee };
  }

  const passwordHash = await hashPassword(input.password);
  return withTenant(tenantId, async (client) => {
    const role = await client.query<{ role_id: string }>(
      `SELECT role_id FROM banking.roles WHERE tenant_id = $1 AND code = $2 AND active = true LIMIT 1`,
      [tenantId, input.roleCode],
    );
    if (!role.rows[0]) {
      throw new IdentityCreateError(400, "UNKNOWN_ROLE", `Role ${input.roleCode} is not configured for this bank.`);
    }

    const employeeNo = input.employeeNo ?? shortCode("EMP");
    const existing = await client.query(
      `SELECT 1 FROM banking.users WHERE tenant_id = $1 AND email = $2
       UNION ALL SELECT 1 FROM banking.employees WHERE tenant_id = $1 AND employee_no = $2 LIMIT 1`,
      [tenantId, input.email, employeeNo],
    );
    if (existing.rowCount) {
      throw new IdentityCreateError(409, "EMPLOYEE_EXISTS", "An employee with this email or employee number already exists.");
    }

    let branch: string | null = null;
    if (branchId) {
      const found = await client.query(
        `SELECT 1 FROM banking.branches WHERE tenant_id = $1 AND branch_id = $2`,
        [tenantId, branchId],
      );
      if (!found.rowCount) {
        throw new IdentityCreateError(400, "UNKNOWN_BRANCH", "The selected branch does not exist.");
      }
      branch = branchId;
    }

    const departmentId = await resolveLookup(client, tenantId, "departments", "name", input.department);
    const designationId = await resolveLookup(client, tenantId, "designations", "title", input.designation);

    const user = await client.query<{ user_id: string }>(
      `INSERT INTO banking.users (tenant_id, user_type, email, display_name, status)
       VALUES ($1,'EMPLOYEE',$2,$3,'ACTIVE') RETURNING user_id`,
      [tenantId, input.email, input.fullName],
    );
    const userId = user.rows[0].user_id;
    await client.query(
      `INSERT INTO banking.credentials (tenant_id, user_id, password_hash)
       VALUES ($1,$2,$3)`,
      [tenantId, userId, passwordHash],
    );
    const employee = await client.query<{
      employee_id: string;
      employee_no: string;
      status: string;
      joining_date: string;
    }>(
      `INSERT INTO banking.employees
         (tenant_id, employee_no, user_id, branch_id, department_id, designation_id, status)
       VALUES ($1,$2,$3,$4,$5,$6,'ACTIVE')
       RETURNING employee_id, employee_no, status, joining_date`,
      [tenantId, employeeNo, userId, branch, departmentId, designationId],
    );
    await client.query(
      `INSERT INTO banking.user_roles (tenant_id, user_id, role_id, branch_id)
       VALUES ($1,$2,$3,$4)`,
      [tenantId, userId, role.rows[0].role_id, branch],
    );
    await client.query(
      `INSERT INTO banking.audit_events
         (tenant_id, actor_type, actor_id, action, entity_type, entity_id, payload_json)
       VALUES ($1,'EMPLOYEE',$2,'IDENTITY.EMPLOYEE_CREATED','EMPLOYEE',$3,$4::jsonb)`,
      [tenantId, actorId, employee.rows[0].employee_no, JSON.stringify({ roleCode: input.roleCode })],
    );

    return {
      employee: {
        employeeId: employee.rows[0].employee_id,
        employeeNo: employee.rows[0].employee_no,
        fullName: input.fullName,
        email: input.email,
        roleCode: input.roleCode,
        status: employee.rows[0].status,
        joiningDate: employee.rows[0].joining_date,
      },
    };
  });
}

export async function createCustomerIdentity(session: Session, input: CustomerCreateInput) {
  const tenantId = requireTenant(session);
  const branchId = input.branchId ?? session.branchId ?? undefined;
  const { actorId, actorName } = actor(session);

  if (session.mode === "SANDBOX") {
    const store = getStore();
    const branch =
      store.branches.find((b) => b.id === branchId && b.bankId === tenantId) ??
      store.branches.find((b) => b.bankId === tenantId);
    const product = store.products.find((p) => p.bankId === tenantId);
    if (!branch || !product) {
      throw new IdentityCreateError(400, "BANK_SETUP_REQUIRED", "Create a branch and banking product first.");
    }
    const result = createCustomerOnboarding({
      bankId: tenantId,
      branchId: branch.id,
      fullName: input.fullName,
      customerType: "INDIVIDUAL",
      dob: "1990-01-01",
      gender: "Not specified",
      mobile: input.mobile ?? "",
      email: input.email,
      address: "Synthetic address",
      occupation: "Not specified",
      panNumber: "",
      nomineeName: "",
      nomineeRelation: "",
      productId: product.id,
      password: input.password,
      actorId,
      actorName,
    });
    return { customer: result.customer, approval: result.approval };
  }

  const passwordHash = await hashPassword(input.password);
  return withTenant(tenantId, async (client) => {
    const role = await client.query<{ role_id: string }>(
      `SELECT role_id FROM banking.roles WHERE tenant_id = $1 AND code = 'RetailCustomer' AND active = true LIMIT 1`,
      [tenantId],
    );
    if (!role.rows[0]) {
      throw new IdentityCreateError(400, "UNKNOWN_ROLE", "The RetailCustomer role is not configured for this bank.");
    }

    const customerNo = input.customerNo ?? shortCode("CUST");
    const existing = await client.query(
      `SELECT 1 FROM banking.users WHERE tenant_id = $1 AND email = $2
       UNION ALL SELECT 1 FROM banking.customers WHERE tenant_id = $1 AND customer_no = $2 LIMIT 1`,
      [tenantId, input.email, customerNo],
    );
    if (existing.rowCount) {
      throw new IdentityCreateError(409, "CUSTOMER_EXISTS", "A customer with this email or customer number already exists.");
    }

    let branch: string | null = null;
    if (branchId) {
      const found = await client.query(
        `SELECT 1 FROM banking.branches WHERE tenant_id = $1 AND branch_id = $2`,
        [tenantId, branchId],
      );
      if (!found.rowCount) {
        throw new IdentityCreateError(400, "UNKNOWN_BRANCH", "The selected branch does not exist.");
      }
      branch = branchId;
    }

    const user = await client.query<{ user_id: string }>(
      `INSERT INTO banking.users (tenant_id, user_type, email, display_name, status)
       VALUES ($1,'CUSTOMER',$2,$3,'ACTIVE') RETURNING user_id`,
      [tenantId, input.email, input.fullName],
    );
    const userId = user.rows[0].user_id;
    await client.query(
      `INSERT INTO banking.credentials (tenant_id, user_id, password_hash) VALUES ($1,$2,$3)`,
      [tenantId, userId, passwordHash],
    );
    const customer = await client.query<{
      customer_id: string;
      customer_no: string;
      status: string;
    }>(
      `INSERT INTO banking.customers
         (tenant_id, customer_no, user_id, primary_branch_id, customer_type, full_name, status, is_synthetic)
       VALUES ($1,$2,$3,$4,$5,$6,'KYC_PENDING',true)
       RETURNING customer_id, customer_no, status`,
      [tenantId, customerNo, userId, branch, input.customerType, input.fullName],
    );
    await client.query(
      `INSERT INTO banking.user_roles (tenant_id, user_id, role_id, branch_id) VALUES ($1,$2,$3,$4)`,
      [tenantId, userId, role.rows[0].role_id, branch],
    );
    await client.query(
      `INSERT INTO banking.audit_events
         (tenant_id, actor_type, actor_id, action, entity_type, entity_id, payload_json)
       VALUES ($1,'EMPLOYEE',$2,'IDENTITY.CUSTOMER_CREATED','CUSTOMER',$3,$4::jsonb)`,
      [tenantId, actorId, customer.rows[0].customer_no, JSON.stringify({ customerType: input.customerType })],
    );

    return {
      customer: {
        customerId: customer.rows[0].customer_id,
        customerNo: customer.rows[0].customer_no,
        fullName: input.fullName,
        email: input.email,
        customerType: input.customerType,
        status: customer.rows[0].status,
      },
    };
  });
}
