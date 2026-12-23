import "server-only";
import type { PoolClient } from "pg";
import type { Session } from "@/lib/auth/session";
import { withTenant } from "@/lib/db/pool";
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
  mobile?: string;
  roleCode?: string;
  roleCodes?: string[];
  branchId?: string;
  department?: string;
  designation?: string;
  signatureSerialNo?: string;
  joiningDate?: string;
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

async function resolveRoles(client: PoolClient, tenantId: string, codes: string[]): Promise<string[]> {
  const unique = [...new Set(codes)];
  if (!unique.length) throw new IdentityManageError(400, "ROLE_REQUIRED", "Select at least one role.");
  return Promise.all(unique.map((code) => resolveRole(client, tenantId, code)));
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

export async function updateEmployeeIdentity(session: Session, employeeId: string, input: EmployeeUpdateInput) {
  const tenantId = requireTenant(session);
  const { actorId, actorName } = actor(session);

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

    const roleCodes = input.roleCodes ?? (input.roleCode ? [input.roleCode] : undefined);
    const roleIds = roleCodes ? await resolveRoles(client, tenantId, roleCodes) : [];
    if (input.branchId) await ensureBranch(client, tenantId, input.branchId);
    if (input.signatureSerialNo) {
      const duplicate = await client.query(
        `SELECT 1 FROM banking.employees WHERE tenant_id = $1 AND signature_serial_no = $2 AND employee_id <> $3`,
        [tenantId, input.signatureSerialNo.trim(), employeeId],
      );
      if (duplicate.rowCount) {
        throw new IdentityManageError(409, "SIGNATURE_SERIAL_EXISTS", "Signature serial number is already used.");
      }
    }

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

    if ((input.fullName || input.email || input.mobile || input.status) && row.user_id) {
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
      if (input.mobile !== undefined) {
        setParams.push(input.mobile.trim() || null);
        sets.push(`mobile = $${setParams.length}`);
      }
      if (input.status) {
        setParams.push(input.status);
        sets.push(`status = $${setParams.length}`);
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
    if (input.signatureSerialNo !== undefined) add("signature_serial_no", input.signatureSerialNo.trim());
    if (input.joiningDate !== undefined) add("joining_date", input.joiningDate);
    if (sets.length) {
      add("updated_at", new Date());
      setParams.push(tenantId, employeeId);
      await client.query(
        `UPDATE banking.employees SET ${sets.join(", ")}
          WHERE tenant_id = $${setParams.length - 1} AND employee_id = $${setParams.length}`,
        setParams,
      );
    }

    if (roleIds.length && row.user_id) {
      await client.query(
        `DELETE FROM banking.user_roles WHERE tenant_id = $1 AND user_id = $2`,
        [tenantId, row.user_id],
      );
      for (const roleId of roleIds) {
        await client.query(
          `INSERT INTO banking.user_roles (tenant_id, user_id, role_id, branch_id)
           VALUES ($1,$2,$3,$4)`,
          [tenantId, row.user_id, roleId, input.branchId ?? row.branch_id],
        );
      }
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
        roleCode: input.roleCode ?? (roleCodes?.length ? roleCodes.join(",") : updated?.role_code ?? null),
        roleCodes: roleCodes ?? (updated?.role_code ? [updated.role_code] : []),
        branchId: input.branchId ?? updated?.branch_id ?? null,
        status: input.status ?? updated?.status ?? row.status,
      },
    };
  });
}

export async function transferEmployeeIdentity(session: Session, employeeId: string, input: EmployeeTransferInput) {
  const tenantId = requireTenant(session);
  const { actorId, actorName } = actor(session);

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

export async function deleteEmployeeIdentity(session: Session, employeeId: string) {
  const tenantId = requireTenant(session);
  const { actorId, actorName } = actor(session);

  return withTenant(tenantId, async (client) => {
    const rowRes = await client.query<{
      employee_id: string;
      employee_no: string;
      user_id: string | null;
      branch_id: string | null;
      email: string | null;
      display_name: string | null;
    }>(
      `SELECT e.employee_id, e.employee_no, e.user_id, e.branch_id,
              u.email, u.display_name
         FROM banking.employees e
         LEFT JOIN banking.users u ON u.tenant_id = e.tenant_id AND u.user_id = e.user_id
        WHERE e.tenant_id = $1 AND e.employee_id = $2
        FOR UPDATE`,
      [tenantId, employeeId],
    );
    const row = rowRes.rows[0];
    if (!row) throw notFound();

    if (row.user_id && row.user_id === session.userId) {
      throw new IdentityManageError(
        403,
        "SELF_DELETE_DENIED",
        "You cannot delete your own active administrator account.",
      );
    }

    let revokedSessions = 0;
    let deletedUserRecord = false;

    if (row.user_id) {
      // Detach as branch manager if referenced
      await client.query(
        `UPDATE banking.branches
            SET manager_user_id = NULL
          WHERE tenant_id = $1 AND manager_user_id = $2`,
        [tenantId, row.user_id],
      );

      // Revoke all active sessions
      const revoked = await client.query(
        `UPDATE banking.sessions
            SET revoked_at = now()
          WHERE tenant_id = $1 AND user_id = $2 AND revoked_at IS NULL`,
        [tenantId, row.user_id],
      );
      revokedSessions = revoked.rowCount ?? 0;

      // Remove employee role assignments
      await client.query(
        `DELETE FROM banking.user_roles WHERE tenant_id = $1 AND user_id = $2`,
        [tenantId, row.user_id],
      );
    }

    // Delete the employee record (cascades employee_transfers & employee_promotions)
    await client.query(
      `DELETE FROM banking.employees WHERE tenant_id = $1 AND employee_id = $2`,
      [tenantId, employeeId],
    );

    if (row.user_id) {
      // Only remove the banking.users row & credentials if not linked to a customer record
      const linkedCustomer = await client.query(
        `SELECT 1 FROM banking.customers WHERE tenant_id = $1 AND user_id = $2 LIMIT 1`,
        [tenantId, row.user_id],
      );
      if (!linkedCustomer.rowCount) {
        await client.query(
          `DELETE FROM banking.credentials WHERE tenant_id = $1 AND user_id = $2`,
          [tenantId, row.user_id],
        );
        await client.query(
          `DELETE FROM banking.users WHERE tenant_id = $1 AND user_id = $2`,
          [tenantId, row.user_id],
        );
        deletedUserRecord = true;
      }
    }

    await writeAudit(client, tenantId, actorId, "IDENTITY.EMPLOYEE_DELETED", row.employee_no, {
      employeeId: row.employee_id,
      email: row.email,
      fullName: row.display_name,
      branchId: row.branch_id,
      revokedSessions,
      deletedUserRecord,
      actorName,
    });

    return {
      deleted: {
        employeeId: row.employee_id,
        employeeNo: row.employee_no,
        email: row.email,
        fullName: row.display_name,
        revokedSessions,
        deletedUserRecord,
      },
    };
  });
}

export async function listEmployeeTransfers(session: Session, employeeId: string) {
  const tenantId = requireTenant(session);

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
  const tenantId = requireTenant(session);
  const { actorId, actorName } = actor(session);

  return withTenant(tenantId, async (client) => {
    const result = await client.query<{
      customer_id: string;
      customer_no: string;
      user_id: string | null;
      full_name: string;
      email: string | null;
      has_credentials: boolean;
      login_enabled: boolean;
    }>(
      `SELECT c.customer_id, c.customer_no, c.user_id, c.full_name, c.email,
              EXISTS (
                SELECT 1 FROM banking.credentials cr
                 WHERE cr.tenant_id = c.tenant_id AND cr.user_id = c.user_id
              ) AS has_credentials,
              EXISTS (
                SELECT 1 FROM banking.credentials cr
                JOIN banking.users u ON u.tenant_id = cr.tenant_id AND u.user_id = cr.user_id
                 WHERE cr.tenant_id = c.tenant_id AND cr.user_id = c.user_id AND u.status = 'ACTIVE'
              ) AS login_enabled
         FROM banking.customers c
        WHERE tenant_id = $1 AND customer_id = $2
        FOR UPDATE`,
      [tenantId, customerId],
    );
    const customer = result.rows[0];
    if (!customer) {
      throw new IdentityManageError(404, "CUSTOMER_NOT_FOUND", "Customer not found.");
    }

    if (input.loginEnabled && (!customer.user_id || !customer.has_credentials)) {
      throw new IdentityManageError(409, "CUSTOMER_LOGIN_UNAVAILABLE", "A customer login identity has not been created.");
    }

    const sets: string[] = [];
    const values: unknown[] = [];
    if (input.fullName !== undefined) {
      values.push(input.fullName.trim());
      sets.push(`full_name = $${values.length}`);
    }
    if (input.email !== undefined) {
      values.push(input.email.trim().toLowerCase());
      sets.push(`email = $${values.length}`);
    }
    if (sets.length) {
      values.push(tenantId, customerId);
      await client.query(
        `UPDATE banking.customers SET ${sets.join(", ")}
          WHERE tenant_id = $${values.length - 1} AND customer_id = $${values.length}`,
        values,
      );
    }

    if (customer.user_id) {
      const userSets: string[] = [];
      const userValues: unknown[] = [];
      if (input.fullName !== undefined) {
        userValues.push(input.fullName.trim());
        userSets.push(`display_name = $${userValues.length}`);
      }
      if (input.email !== undefined) {
        userValues.push(input.email.trim().toLowerCase());
        userSets.push(`email = $${userValues.length}`);
      }
      if (input.loginEnabled !== undefined) {
        userValues.push(input.loginEnabled ? "ACTIVE" : "SUSPENDED");
        userSets.push(`status = $${userValues.length}`);
      }
      if (userSets.length) {
        userValues.push(tenantId, customer.user_id);
        await client.query(
          `UPDATE banking.users SET ${userSets.join(", ")}
            WHERE tenant_id = $${userValues.length - 1} AND user_id = $${userValues.length}`,
          userValues,
        );
      }
      if (input.loginEnabled === false) {
        await client.query(
          `UPDATE banking.sessions SET revoked_at = now()
            WHERE tenant_id = $1 AND user_id = $2 AND revoked_at IS NULL`,
          [tenantId, customer.user_id],
        );
      }
    }

    await client.query(
      `INSERT INTO banking.audit_events
         (tenant_id, actor_type, actor_id, action, entity_type, entity_id, payload_json)
       VALUES ($1,'EMPLOYEE',$2,'IDENTITY.CUSTOMER_UPDATED','CUSTOMER',$3,$4::jsonb)`,
      [tenantId, actorId, customer.customer_no, JSON.stringify({ fields: Object.keys(input), actorName })],
    );

    return {
      customer: {
        customerId: customer.customer_id,
        customerNo: customer.customer_no,
        fullName: input.fullName?.trim() ?? customer.full_name,
        email: input.email?.trim().toLowerCase() ?? customer.email,
        loginEnabled: input.loginEnabled ?? customer.login_enabled,
      },
    };
  });
}
