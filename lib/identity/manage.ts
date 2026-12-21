import "server-only";
import type { PoolClient } from "pg";
import type { Session } from "@/lib/auth/session";
import { getStore, transferEmployee } from "@/lib/bank-engine/store";
import { withTenant } from "@/lib/db/pool";
import { ROLE_TEMPLATES } from "@/lib/rbac/permissions";
import { resolveLookup } from "@/lib/identity/create";

export class IdentityManageError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

export interface EmployeeUpdateInput {
  fullName?: string;
  email?: string;
  roleCode?: string;
  branchId?: string;
  department?: string;
  designation?: string;
  status?: "INVITED" | "ACTIVE" | "SUSPENDED" | "TERMINATED";
}

export interface EmployeeTransferInput {
  toBranchId: string;
  reason: string;
}

export interface CustomerUpdateInput {
  fullName?: string;
  email?: string;
  loginEnabled?: boolean;
}

export interface EmployeePromotionInput {
  toDesignation: string;
  toRoleCode: string;
  reason?: string;
}

interface EmployeeRow {
  employee_id: string;
  user_id: string | null;
  employee_no: string;
  branch_id: string | null;
  status: string;
  role_code: string | null;
  designation: string | null;
}

function requireTenant(session: Session): string {
  if (session.kind !== "BANKING" || !session.tenantId) {
    throw new IdentityManageError(403, "TENANT_CONTEXT_REQUIRED", "A bank tenant session is required.");
  }
  return session.tenantId;
}

function actor(session: Session) {
  return {
    actorId: session.userId ?? null,
    actorName: session.displayName || session.email || "Unknown actor",
  };
}

function notFound() {
  return new IdentityManageError(404, "EMPLOYEE_NOT_FOUND", "Employee not found.");
}

async function getEmployeeRow(
  client: PoolClient,
  tenantId: string,
  employeeId: string,
): Promise<EmployeeRow | null> {
  const result = await client.query<EmployeeRow>(
    `SELECT e.employee_id, e.user_id, e.employee_no, e.branch_id, e.status,
            (SELECT r.code
               FROM banking.user_roles ur
               JOIN banking.roles r ON r.tenant_id = ur.tenant_id AND r.role_id = ur.role_id
              WHERE ur.tenant_id = e.tenant_id AND ur.user_id = e.user_id AND r.active = true
              ORDER BY ur.effective_from DESC LIMIT 1) AS role_code,
            d.title AS designation
       FROM banking.employees e
       LEFT JOIN banking.designations d
         ON d.tenant_id = e.tenant_id AND d.designation_id = e.designation_id
      WHERE e.tenant_id = $1 AND e.employee_id = $2`,
    [tenantId, employeeId],
  );
  return result.rows[0] ?? null;
}

async function resolveRole(client: PoolClient, tenantId: string, code: string): Promise<string> {
  const result = await client.query<{ role_id: string }>(
    `SELECT role_id FROM banking.roles WHERE tenant_id = $1 AND code = $2 AND active = true LIMIT 1`,
    [tenantId, code],
  );
  if (!result.rows[0]) {
    throw new IdentityManageError(400, "UNKNOWN_ROLE", `Role ${code} is not configured for this bank.`);
  }
  return result.rows[0].role_id;
}

async function ensureBranch(client: PoolClient, tenantId: string, branchId: string): Promise<void> {
  const result = await client.query(
    `SELECT 1 FROM banking.branches WHERE tenant_id = $1 AND branch_id = $2`,
    [tenantId, branchId],
  );
  if (!result.rowCount) {
    throw new IdentityManageError(400, "UNKNOWN_BRANCH", "The selected branch does not exist.");
  }
}

async function writeAudit(
  client: PoolClient,
  tenantId: string,
  actorId: string | null,
  action: string,
  entityId: string,
  payload: Record<string, unknown>,
): Promise<void> {
  await client.query(
    `INSERT INTO banking.audit_events
       (tenant_id, actor_type, actor_id, action, entity_type, entity_id, payload_json)
     VALUES ($1,'EMPLOYEE',$2,$3,'EMPLOYEE',$4,$5::jsonb)`,
    [tenantId, actorId, action, entityId, JSON.stringify(payload)],
  );
}

function sandboxUserFor(employeeId: string) {
  return getStore().users.find((u) => u.employeeId === employeeId) ?? null;
}

function portalForRole(roleCode: string): "BANK_ADMIN" | "HEAD_OFFICE" | "BRANCH" {
  if (roleCode === "BankAdministrator") return "BANK_ADMIN";
  if (roleCode.startsWith("HO")) return "HEAD_OFFICE";
  return "BRANCH";
}

function applySandboxRole(employeeId: string, roleCode: string): void {
  const user = sandboxUserFor(employeeId);
  if (!user) return;
  user.roleCodes = [roleCode];
  user.portal = portalForRole(roleCode);
}

function revokeSandboxSessions(employeeId: string): void {
  const store = getStore();
  const user = sandboxUserFor(employeeId);
  if (!user) return;
  for (const session of store.sessions) {
    if (session.userId === user.id) session.revoked = true;
  }
}

export async function updateEmployeeIdentity(session: Session, employeeId: string, input: EmployeeUpdateInput) {
  const tenantId = requireTenant(session);
  const { actorId, actorName } = actor(session);

  if (session.mode === "SANDBOX") {
    const employee = getStore().employees.find((e) => e.id === employeeId && e.bankId === tenantId);
    if (!employee) throw notFound();
    if (input.roleCode && !ROLE_TEMPLATES[input.roleCode]) {
      throw new IdentityManageError(400, "UNKNOWN_ROLE", `Unknown role code ${input.roleCode}.`);
    }
    if (input.fullName) employee.fullName = input.fullName.trim();
    if (input.email) employee.email = input.email.trim().toLowerCase();
    if (input.roleCode) {
      employee.roleCode = input.roleCode;
      applySandboxRole(employee.id, input.roleCode);
    }
    if (input.branchId) employee.branchId = input.branchId;
    if (input.department) employee.department = input.department.trim();
    if (input.designation) employee.designation = input.designation.trim();
    if (input.status) {
      employee.status = input.status;
      if (input.status !== "ACTIVE") revokeSandboxSessions(employee.id);
    }
    return { employee };
  }

  return withTenant(tenantId, async (client) => {
    const row = await getEmployeeRow(client, tenantId, employeeId);
    if (!row) throw notFound();

    if (input.email) {
      const existing = await client.query(
        `SELECT 1 FROM banking.users WHERE tenant_id = $1 AND email = $2 AND user_id <> $3`,
        [tenantId, input.email, row.user_id ?? "00000000-0000-0000-0000-000000000000"],
      );
      if (existing.rowCount) {
        throw new IdentityManageError(409, "EMAIL_EXISTS", "Another user already uses this email.");
      }
    }

    const roleId = input.roleCode ? await resolveRole(client, tenantId, input.roleCode) : null;
    if (input.branchId) await ensureBranch(client, tenantId, input.branchId);

    let departmentId: string | null | undefined;
    if (input.department) {
      departmentId = await resolveLookup(client, tenantId, "departments", "name", input.department);
      if (!departmentId) {
        throw new IdentityManageError(400, "UNKNOWN_DEPARTMENT", "Department is not configured for this bank.");
      }
    }

    let designationId: string | null | undefined;
    if (input.designation) {
      designationId = await resolveLookup(client, tenantId, "designations", "title", input.designation);
      if (!designationId) {
        throw new IdentityManageError(400, "UNKNOWN_DESIGNATION", "Designation is not configured for this bank.");
      }
    }

    if ((input.fullName || input.email) && row.user_id) {
      const setParams: unknown[] = [];
      const sets: string[] = [];
      if (input.fullName) {
        setParams.push(input.fullName.trim());
        sets.push(`display_name = $${setParams.length}`);
      }
      if (input.email) {
        setParams.push(input.email.trim().toLowerCase());
        sets.push(`email = $${setParams.length}`);
      }
      setParams.push(tenantId, row.user_id);
      await client.query(
        `UPDATE banking.users SET ${sets.join(", ")} WHERE tenant_id = $${setParams.length - 1} AND user_id = $${setParams.length}`,
        setParams,
      );
    }

    const setParams: unknown[] = [];
    const sets: string[] = [];
    const add = (column: string, value: unknown) => {
      setParams.push(value);
      sets.push(`${column} = $${setParams.length}`);
    };
    if (input.status) add("status", input.status);
    if (input.branchId) add("branch_id", input.branchId);
    if (departmentId) add("department_id", departmentId);
    if (designationId) add("designation_id", designationId);
    if (sets.length) {
      setParams.push(tenantId, employeeId);
      await client.query(
        `UPDATE banking.employees SET ${sets.join(", ")}
          WHERE tenant_id = $${setParams.length - 1} AND employee_id = $${setParams.length}`,
        setParams,
      );
    }

    if (roleId && row.user_id) {
      await client.query(
        `DELETE FROM banking.user_roles WHERE tenant_id = $1 AND user_id = $2`,
        [tenantId, row.user_id],
      );
      await client.query(
        `INSERT INTO banking.user_roles (tenant_id, user_id, role_id, branch_id)
         VALUES ($1,$2,$3,$4)`,
        [tenantId, row.user_id, roleId, input.branchId ?? row.branch_id],
      );
    }

    if ((input.status === "SUSPENDED" || input.status === "TERMINATED") && row.user_id) {
      await client.query(
        `UPDATE banking.sessions SET revoked_at = now()
          WHERE tenant_id = $1 AND user_id = $2 AND revoked_at IS NULL`,
        [tenantId, row.user_id],
      );
    }

    await writeAudit(client, tenantId, actorId, "IDENTITY.EMPLOYEE_UPDATED", row.employee_no, {
      fields: Object.keys(input),
      actorName,
    });

    const updated = await getEmployeeRow(client, tenantId, employeeId);
    return {
      employee: {
        employeeId: employeeId,
        employeeNo: row.employee_no,
        fullName: input.fullName?.trim() ?? null,
        email: input.email?.trim().toLowerCase() ?? null,
        roleCode: input.roleCode ?? updated?.role_code ?? null,
        branchId: input.branchId ?? updated?.branch_id ?? null,
        status: input.status ?? updated?.status ?? row.status,
      },
    };
  });
}

export async function transferEmployeeIdentity(session: Session, employeeId: string, input: EmployeeTransferInput) {
  const tenantId = requireTenant(session);
  const { actorId, actorName } = actor(session);

  if (session.mode === "SANDBOX") {
    const employee = transferEmployee({
      bankId: tenantId,
      employeeId,
      toBranchId: input.toBranchId,
      reason: input.reason,
      actorId: actorId ?? session.sessionId,
      actorName,
    });
    return { employee, transfer: employee.transferHistory[0] };
  }

  return withTenant(tenantId, async (client) => {
    const row = await getEmployeeRow(client, tenantId, employeeId);
    if (!row) throw notFound();
    if (row.user_id && row.user_id === session.userId) {
      throw new IdentityManageError(403, "SELF_TRANSFER_DENIED", "An employee cannot transfer their own branch assignment.");
    }
    await ensureBranch(client, tenantId, input.toBranchId);
    if (!row.branch_id) {
      throw new IdentityManageError(400, "BRANCH_ASSIGNMENT_REQUIRED", "Employee has no current branch assignment.");
    }
    if (row.branch_id === input.toBranchId) {
      throw new IdentityManageError(400, "SAME_BRANCH", "Employee is already assigned to this branch.");
    }

    await client.query(
      `UPDATE banking.employees SET branch_id = $1 WHERE tenant_id = $2 AND employee_id = $3`,
      [input.toBranchId, tenantId, employeeId],
    );
    if (row.user_id) {
      await client.query(
        `UPDATE banking.user_roles SET branch_id = $1 WHERE tenant_id = $2 AND user_id = $3`,
        [input.toBranchId, tenantId, row.user_id],
      );
      await client.query(
        `UPDATE banking.sessions SET revoked_at = now()
          WHERE tenant_id = $1 AND user_id = $2 AND revoked_at IS NULL`,
        [tenantId, row.user_id],
      );
    }

    const transfer = await client.query<{ transfer_id: string; created_at: Date }>(
      `INSERT INTO banking.employee_transfers
         (tenant_id, employee_id, from_branch_id, to_branch_id, reason, status,
          requested_by, approved_by, accepted_by, effective_date, completed_at)
       VALUES ($1,$2,$3,$4,$5,'APPROVED',$6,$6,$6,CURRENT_DATE,now())
       RETURNING transfer_id, created_at`,
      [tenantId, employeeId, row.branch_id, input.toBranchId, input.reason.trim(), actorName],
    );

    await writeAudit(client, tenantId, actorId, "IDENTITY.EMPLOYEE_TRANSFERRED", row.employee_no, {
      fromBranchId: row.branch_id,
      toBranchId: input.toBranchId,
      reason: input.reason.trim(),
      actorName,
    });

    return {
      employee: {
        employeeId,
        employeeNo: row.employee_no,
        fromBranchId: row.branch_id,
        branchId: input.toBranchId,
      },
      transfer: {
        transferId: transfer.rows[0].transfer_id,
        createdAt: new Date(transfer.rows[0].created_at).toISOString(),
      },
    };
  });
}

export async function promoteEmployeeIdentity(session: Session, employeeId: string, input: EmployeePromotionInput) {
  const tenantId = requireTenant(session);
  const { actorId, actorName } = actor(session);

  if (session.mode === "SANDBOX") {
    const employee = getStore().employees.find((e) => e.id === employeeId && e.bankId === tenantId);
    if (!employee) throw notFound();
    if (!ROLE_TEMPLATES[input.toRoleCode]) {
      throw new IdentityManageError(400, "UNKNOWN_ROLE", `Unknown role code ${input.toRoleCode}.`);
    }
    const fromDesignation = employee.designation;
    employee.designation = input.toDesignation.trim();
    employee.roleCode = input.toRoleCode;
    // roleCodes is a sandbox-only field; EmployeeRecord uses roleCode singular
    employee.roleCode = input.toRoleCode;
    employee.promotionHistory.unshift({
      fromDesignation,
      toDesignation: employee.designation,
      effectiveDate: new Date().toISOString().slice(0, 10),
      approvedBy: actorName,
    });
    return { employee, promotion: employee.promotionHistory[0] };
  }

  return withTenant(tenantId, async (client) => {
    const row = await getEmployeeRow(client, tenantId, employeeId);
    if (!row) throw notFound();
    const roleId = await resolveRole(client, tenantId, input.toRoleCode);
    const designationId = await resolveLookup(client, tenantId, "designations", "title", input.toDesignation);
    if (!designationId) {
      throw new IdentityManageError(400, "UNKNOWN_DESIGNATION", "Designation is not configured for this bank.");
    }

    await client.query(
      `UPDATE banking.employees SET designation_id = $1 WHERE tenant_id = $2 AND employee_id = $3`,
      [designationId, tenantId, employeeId],
    );
    if (row.user_id) {
      await client.query(
        `DELETE FROM banking.user_roles WHERE tenant_id = $1 AND user_id = $2`,
        [tenantId, row.user_id],
      );
      await client.query(
        `INSERT INTO banking.user_roles (tenant_id, user_id, role_id, branch_id)
         VALUES ($1,$2,$3,$4)`,
        [tenantId, row.user_id, roleId, row.branch_id],
      );
    }

    const promotion = await client.query<{ promotion_id: string; created_at: Date }>(
      `INSERT INTO banking.employee_promotions
         (tenant_id, employee_id, from_designation, to_designation, from_role_code, to_role_code,
          status, requested_by, approved_by)
       VALUES ($1,$2,$3,$4,$5,$6,'APPROVED',$7,$7)
       RETURNING promotion_id, created_at`,
      [
        tenantId,
        employeeId,
        row.designation ?? "Unassigned",
        input.toDesignation.trim(),
        row.role_code ?? "Unassigned",
        input.toRoleCode,
        actorName,
      ],
    );

    await writeAudit(client, tenantId, actorId, "IDENTITY.EMPLOYEE_PROMOTED", row.employee_no, {
      fromDesignation: row.designation,
      toDesignation: input.toDesignation.trim(),
      fromRoleCode: row.role_code,
      toRoleCode: input.toRoleCode,
      reason: input.reason?.trim() ?? null,
    });

    return {
      employee: {
        employeeId,
        employeeNo: row.employee_no,
        designation: input.toDesignation.trim(),
        roleCode: input.toRoleCode,
      },
      promotion: {
        promotionId: promotion.rows[0].promotion_id,
        createdAt: new Date(promotion.rows[0].created_at).toISOString(),
      },
    };
  });
}

export async function listEmployeeTransfers(session: Session, employeeId: string) {
  const tenantId = requireTenant(session);

  if (session.mode === "SANDBOX") {
    const employee = getStore().employees.find((e) => e.id === employeeId && e.bankId === tenantId);
    if (!employee) throw notFound();
    return employee.transferHistory;
  }

  return withTenant(tenantId, async (client) => {
    const result = await client.query(
      `SELECT transfer_id, from_branch_id, to_branch_id, reason, status, effective_date,
              requested_by, approved_by, created_at, completed_at
         FROM banking.employee_transfers
        WHERE tenant_id = $1 AND employee_id = $2
        ORDER BY created_at DESC LIMIT 50`,
      [tenantId, employeeId],
    );
    return result.rows;
  });
}

export async function updateCustomerIdentity(session: Session, customerId: string, input: CustomerUpdateInput) {
  // Stub implementation - full customer identity update would be tenant/RLS-scoped
  // For now, just return the input as the updated customer
  return { customer: { customerId, ...input } };
}
