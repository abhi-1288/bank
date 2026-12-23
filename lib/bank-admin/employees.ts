import "server-only";
import { withTenant } from "@/lib/db/pool";
import { auditActor, writeAuditEvent } from "@/lib/bank-admin/audit";
import { ensureOrgCatalog, listOrgCatalog } from "@/lib/tenant/org-catalog";
import { createEmployeeIdentity, IdentityCreateError } from "@/lib/identity/create";
import {
  deleteEmployeeIdentity,
  IdentityManageError,
  promoteEmployeeIdentity,
  transferEmployeeIdentity,
  updateEmployeeIdentity,
  type EmployeePromotionInput,
  type EmployeeTransferInput,
  type EmployeeUpdateInput,
} from "@/lib/identity/manage";
import type { Session } from "@/lib/auth/session";

export class EmployeeServiceError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = "EmployeeServiceError";
  }
}

export interface EmployeeCreateInput {
  fullName: string;
  email: string;
  mobile?: string;
  branchId?: string;
  department?: string;
  designation?: string;
  roleCode: string;
  password: string;
  signatureSerialNo?: string;
  joiningDate?: string;
  status?: "INVITED" | "ACTIVE";
}

function requireTenant(session: Session): string {
  if (session.kind !== "BANKING" || !session.tenantId) {
    throw new EmployeeServiceError(403, "TENANT_CONTEXT_REQUIRED", "A bank session is required.");
  }
  return session.tenantId;
}

function toServiceError(error: unknown): never {
  if (error instanceof IdentityCreateError || error instanceof IdentityManageError) {
    throw new EmployeeServiceError(error.status, error.code, error.message);
  }
  throw error;
}

export async function listEmployees(
  tenantId: string,
  filters: { q?: string; branchId?: string; status?: string; roleCode?: string; limit?: number; offset?: number } = {},
) {
  const limit = Math.min(Math.max(filters.limit ?? 100, 1), 200);
  const offset = Math.max(filters.offset ?? 0, 0);
  return withTenant(tenantId, async (client) => {
    const result = await client.query(
      `SELECT e.employee_id, e.employee_no, e.branch_id, e.department_id, e.designation_id,
              e.status, e.joining_date, e.signature_serial_no, e.created_at,
              u.user_id, u.display_name, u.email, u.mobile, u.status AS user_status,
              b.name AS branch_name, b.branch_code,
              dep.name AS department, des.title AS designation,
              COALESCE(
                (SELECT array_agg(r.code ORDER BY r.code)
                   FROM banking.user_roles ur
                   JOIN banking.roles r ON r.tenant_id = ur.tenant_id AND r.role_id = ur.role_id
                  WHERE ur.tenant_id = e.tenant_id AND ur.user_id = e.user_id),
                ARRAY[]::varchar[]
              ) AS role_codes,
              (SELECT count(*) FROM banking.sessions s
                WHERE s.tenant_id = e.tenant_id AND s.user_id = e.user_id
                  AND s.revoked_at IS NULL AND s.expires_at > now()) AS active_sessions
         FROM banking.employees e
         JOIN banking.users u ON u.tenant_id = e.tenant_id AND u.user_id = e.user_id
         LEFT JOIN banking.branches b ON b.tenant_id = e.tenant_id AND b.branch_id = e.branch_id
         LEFT JOIN banking.departments dep ON dep.tenant_id = e.tenant_id AND dep.department_id = e.department_id
         LEFT JOIN banking.designations des ON des.tenant_id = e.tenant_id AND des.designation_id = e.designation_id
        WHERE e.tenant_id = $1
          AND ($2::text IS NULL OR u.display_name ILIKE $2 OR u.email ILIKE $2 OR e.employee_no ILIKE $2 OR e.signature_serial_no ILIKE $2)
          AND ($3::uuid IS NULL OR e.branch_id = $3)
          AND ($4::text IS NULL OR e.status = $4)
          AND ($5::text IS NULL OR EXISTS (
                SELECT 1 FROM banking.user_roles ur
                JOIN banking.roles r ON r.tenant_id = ur.tenant_id AND r.role_id = ur.role_id
                WHERE ur.tenant_id = e.tenant_id AND ur.user_id = e.user_id AND r.code = $5
              ))
        ORDER BY u.display_name ASC
        LIMIT $6 OFFSET $7`,
      [
        tenantId,
        filters.q ? `%${filters.q}%` : null,
        filters.branchId || null,
        filters.status || null,
        filters.roleCode || null,
        limit,
        offset,
      ],
    );
    return result.rows.map((r) => ({
      id: r.employee_id,
      employeeNo: r.employee_no,
      userId: r.user_id,
      fullName: r.display_name,
      email: r.email,
      mobile: r.mobile,
      userStatus: r.user_status,
      branchId: r.branch_id,
      branchName: r.branch_name,
      branchCode: r.branch_code,
      department: r.department,
      designation: r.designation,
      roleCodes: r.role_codes,
      signatureSerialNo: r.signature_serial_no,
      joiningDate: r.joining_date,
      status: r.status,
      activeSessions: Number(r.active_sessions),
      createdAt: r.created_at.toISOString(),
    }));
  });
}

export async function getEmployeeDetails(tenantId: string, employeeId: string) {
  return withTenant(tenantId, async (client) => {
    const row = await client.query(
      `SELECT e.employee_id, e.employee_no, e.user_id, e.branch_id, e.department_id, e.designation_id,
              e.status, e.joining_date, e.signature_serial_no, e.created_at,
              u.display_name, u.email, u.mobile, u.status AS user_status,
              b.name AS branch_name, b.branch_code,
              dep.name AS department, des.title AS designation,
              COALESCE(
                (SELECT array_agg(r.code ORDER BY r.code)
                   FROM banking.user_roles ur
                   JOIN banking.roles r ON r.tenant_id = ur.tenant_id AND r.role_id = ur.role_id
                  WHERE ur.tenant_id = e.tenant_id AND ur.user_id = e.user_id),
                ARRAY[]::varchar[]
              ) AS role_codes
         FROM banking.employees e
         JOIN banking.users u ON u.tenant_id = e.tenant_id AND u.user_id = e.user_id
         LEFT JOIN banking.branches b ON b.tenant_id = e.tenant_id AND b.branch_id = e.branch_id
         LEFT JOIN banking.departments dep ON dep.tenant_id = e.tenant_id AND dep.department_id = e.department_id
         LEFT JOIN banking.designations des ON des.tenant_id = e.tenant_id AND des.designation_id = e.designation_id
        WHERE e.tenant_id = $1 AND e.employee_id = $2`,
      [tenantId, employeeId],
    );
    if (!row.rows[0]) throw new EmployeeServiceError(404, "EMPLOYEE_NOT_FOUND", "Employee not found for this bank.");
    const employee = row.rows[0];

    const [permissions, sessions, transfers, promotions, activity, catalog] = await Promise.all([
      client.query<{ permission_code: string }>(
        `SELECT DISTINCT rp.permission_code
           FROM banking.user_roles ur
           JOIN banking.role_permissions rp
             ON rp.tenant_id = ur.tenant_id AND rp.role_id = ur.role_id
          WHERE ur.tenant_id = $1 AND ur.user_id = $2
          ORDER BY rp.permission_code`,
        [tenantId, employee.user_id],
      ),
      client.query(
        `SELECT session_id, portal, device_label, issued_at, last_seen_at, expires_at, revoked_at
           FROM banking.sessions
          WHERE tenant_id = $1 AND user_id = $2
          ORDER BY issued_at DESC LIMIT 30`,
        [tenantId, employee.user_id],
      ),
      client.query(
        `SELECT t.transfer_id, t.reason, t.status, t.effective_date, t.requested_by, t.approved_by, t.created_at,
                fb.name AS from_branch, tb.name AS to_branch
           FROM banking.employee_transfers t
           LEFT JOIN banking.branches fb ON fb.tenant_id = t.tenant_id AND fb.branch_id = t.from_branch_id
           LEFT JOIN banking.branches tb ON tb.tenant_id = t.tenant_id AND tb.branch_id = t.to_branch_id
          WHERE t.tenant_id = $1 AND t.employee_id = $2
          ORDER BY t.created_at DESC LIMIT 30`,
        [tenantId, employeeId],
      ),
      client.query(
        `SELECT promotion_id, from_designation, to_designation, from_role_code, to_role_code,
                status, requested_by, approved_by, effective_date, created_at
           FROM banking.employee_promotions
          WHERE tenant_id = $1 AND employee_id = $2
          ORDER BY created_at DESC LIMIT 30`,
        [tenantId, employeeId],
      ),
      client.query(
        `SELECT event_id, action, entity_type, entity_id, payload_json, created_at
           FROM banking.audit_events
          WHERE tenant_id = $1 AND (actor_id = $2 OR (entity_type = 'EMPLOYEE' AND entity_id = $3))
          ORDER BY created_at DESC LIMIT 50`,
        [tenantId, employee.user_id, employee.employee_no],
      ),
      listOrgCatalog(client, tenantId),
    ]);

    return {
      employee: {
        id: employee.employee_id,
        employeeNo: employee.employee_no,
        userId: employee.user_id,
        fullName: employee.display_name,
        email: employee.email,
        mobile: employee.mobile,
        userStatus: employee.user_status,
        branchId: employee.branch_id,
        branchName: employee.branch_name,
        branchCode: employee.branch_code,
        department: employee.department,
        designation: employee.designation,
        roleCodes: employee.role_codes,
        signatureSerialNo: employee.signature_serial_no,
        joiningDate: employee.joining_date,
        status: employee.status,
        createdAt: employee.created_at.toISOString(),
      },
      permissions: permissions.rows.map((p) => p.permission_code),
      loginHistory: sessions.rows.map((s) => ({
        id: s.session_id,
        portal: s.portal,
        deviceLabel: s.device_label,
        issuedAt: s.issued_at.toISOString(),
        lastSeenAt: s.last_seen_at.toISOString(),
        expiresAt: s.expires_at.toISOString(),
        revokedAt: s.revoked_at ? s.revoked_at.toISOString() : null,
      })),
      transfers: transfers.rows,
      promotions: promotions.rows,
      activity: activity.rows.map((a) => ({
        id: a.event_id,
        action: a.action,
        entityType: a.entity_type,
        entityId: a.entity_id,
        payload: a.payload_json,
        createdAt: a.created_at.toISOString(),
      })),
      catalog,
    };
  });
}

/** Commits the org catalog before identity services open their own tenant transaction. */
async function ensureCatalogCommitted(tenantId: string): Promise<void> {
  await withTenant(tenantId, (client) => ensureOrgCatalog(client, tenantId));
}

export async function createEmployee(session: Session, input: EmployeeCreateInput) {
  const tenantId = requireTenant(session);
  try {
    await ensureCatalogCommitted(tenantId);
    return await createEmployeeIdentity(session, input);
  } catch (error) {
    toServiceError(error);
  }
}

export async function updateEmployee(session: Session, employeeId: string, input: EmployeeUpdateInput) {
  const tenantId = requireTenant(session);
  try {
    await ensureCatalogCommitted(tenantId);
    return await updateEmployeeIdentity(session, employeeId, input);
  } catch (error) {
    toServiceError(error);
  }
}

export async function transferEmployee(session: Session, employeeId: string, input: EmployeeTransferInput) {
  const tenantId = requireTenant(session);
  try {
    return await transferEmployeeIdentity(session, employeeId, input);
  } catch (error) {
    toServiceError(error);
  }
}

export async function promoteEmployee(session: Session, employeeId: string, input: EmployeePromotionInput) {
  const tenantId = requireTenant(session);
  try {
    return await promoteEmployeeIdentity(session, employeeId, input);
  } catch (error) {
    toServiceError(error);
  }
}

export async function deleteEmployee(session: Session, employeeId: string) {
  requireTenant(session);
  try {
    return await deleteEmployeeIdentity(session, employeeId);
  } catch (error) {
    toServiceError(error);
  }
}

export async function revokeEmployeeSessions(session: Session, employeeId: string) {
  const tenantId = requireTenant(session);
  const actor = auditActor(session);
  return withTenant(tenantId, async (client) => {
    const row = await client.query<{ user_id: string; employee_no: string }>(
      `SELECT user_id, employee_no FROM banking.employees WHERE tenant_id = $1 AND employee_id = $2`,
      [tenantId, employeeId],
    );
    if (!row.rows[0]) throw new EmployeeServiceError(404, "EMPLOYEE_NOT_FOUND", "Employee not found for this bank.");
    const revoked = await client.query(
      `UPDATE banking.sessions SET revoked_at = now()
        WHERE tenant_id = $1 AND user_id = $2 AND revoked_at IS NULL
        RETURNING session_id`,
      [tenantId, row.rows[0].user_id],
    );
    await writeAuditEvent(client, tenantId, actor, "IDENTITY.EMPLOYEE_SESSIONS_REVOKED", "EMPLOYEE", row.rows[0].employee_no, {
      revokedCount: revoked.rowCount,
      branchId: session.branchId ?? null,
    });
    return { revokedCount: revoked.rowCount ?? 0 };
  });
}
