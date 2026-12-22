import "server-only";
import type { PoolClient } from "pg";
import { withTenant } from "@/lib/db/pool";
import { auditActor, writeAuditEvent, type AuditActor } from "@/lib/bank-admin/audit";

export class BranchServiceError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = "BranchServiceError";
  }
}

export interface BranchInput {
  name: string;
  branchCode: string;
  ifsc: string;
  address?: string;
  city: string;
  state?: string;
  pinCode?: string;
  contactPhone?: string;
  contactEmail?: string;
  openingDate?: string;
  managerName?: string;
  managerUserId?: string;
  status?: "DRAFT" | "ACTIVE" | "SUSPENDED" | "CLOSED";
}

interface BranchRow {
  branch_id: string;
  branch_code: string;
  ifsc: string;
  name: string;
  address: string | null;
  city: string;
  state: string | null;
  pin_code: string | null;
  contact_phone: string | null;
  contact_email: string | null;
  opening_date: string;
  manager_name: string | null;
  manager_user_id: string | null;
  status: string;
  created_at: Date;
  updated_at: Date;
  employee_count?: string;
  customer_count?: string;
  account_count?: string;
}

function mapBranch(row: BranchRow) {
  return {
    id: row.branch_id,
    branchCode: row.branch_code,
    ifsc: row.ifsc,
    name: row.name,
    address: row.address,
    city: row.city,
    state: row.state,
    pinCode: row.pin_code,
    contactPhone: row.contact_phone,
    contactEmail: row.contact_email,
    openingDate: row.opening_date,
    managerName: row.manager_name,
    managerUserId: row.manager_user_id,
    status: row.status,
    createdAt: row.created_at.toISOString(),
    updatedAt: row.updated_at.toISOString(),
    employeeCount: Number(row.employee_count ?? 0),
    customerCount: Number(row.customer_count ?? 0),
    accountCount: Number(row.account_count ?? 0),
  };
}

const BRANCH_SELECT = `
  SELECT b.*,
         (SELECT count(*) FROM banking.employees e
           WHERE e.tenant_id = b.tenant_id AND e.branch_id = b.branch_id) AS employee_count,
         (SELECT count(*) FROM banking.customers c
           WHERE c.tenant_id = b.tenant_id AND c.primary_branch_id = b.branch_id AND c.is_synthetic = false) AS customer_count,
         (SELECT count(*) FROM public.bank_accounts a
           WHERE a.tenant_id = b.tenant_id AND a.home_branch_id = b.branch_id) AS account_count
    FROM banking.branches b
`;

async function resolveManager(client: PoolClient, tenantId: string, input: Pick<BranchInput, "managerName" | "managerUserId">) {
  let managerName = input.managerName?.trim() || null;
  const managerUserId = input.managerUserId || null;
  if (managerUserId) {
    const found = await client.query<{ user_id: string; display_name: string }>(
      `SELECT user_id, display_name FROM banking.users
        WHERE tenant_id = $1 AND user_id = $2 AND user_type = 'EMPLOYEE'`,
      [tenantId, managerUserId],
    );
    if (!found.rows[0]) {
      throw new BranchServiceError(400, "UNKNOWN_MANAGER", "The selected branch manager is not an employee of this bank.");
    }
    managerName = managerName ?? found.rows[0].display_name;
  }
  return { managerName, managerUserId };
}

export async function listBranches(tenantId: string, filters: { q?: string; status?: string } = {}) {
  return withTenant(tenantId, async (client) => {
    const result = await client.query<BranchRow>(
      `${BRANCH_SELECT}
        WHERE b.tenant_id = $1
          AND ($2::text IS NULL OR b.name ILIKE $2 OR b.branch_code ILIKE $2 OR b.ifsc ILIKE $2 OR b.city ILIKE $2)
          AND ($3::text IS NULL OR b.status = $3)
        ORDER BY b.branch_code ASC`,
      [tenantId, filters.q ? `%${filters.q}%` : null, filters.status || null],
    );
    return result.rows.map(mapBranch);
  });
}

export async function getBranchDetails(tenantId: string, branchId: string) {
  return withTenant(tenantId, async (client) => {
    const branch = await client.query<BranchRow>(`${BRANCH_SELECT} WHERE b.tenant_id = $1 AND b.branch_id = $2`, [
      tenantId,
      branchId,
    ]);
    if (!branch.rows[0]) throw new BranchServiceError(404, "BRANCH_NOT_FOUND", "Branch not found for this bank.");

    const [employees, customers, accounts, performance, activity] = await Promise.all([
      client.query(
        `SELECT e.employee_id, e.employee_no, e.status, e.joining_date, u.display_name, u.email,
                (SELECT r.code FROM banking.user_roles ur
                   JOIN banking.roles r ON r.tenant_id = ur.tenant_id AND r.role_id = ur.role_id
                  WHERE ur.tenant_id = e.tenant_id AND ur.user_id = e.user_id
                  ORDER BY ur.effective_from DESC LIMIT 1) AS role_code
           FROM banking.employees e
           JOIN banking.users u ON u.tenant_id = e.tenant_id AND u.user_id = e.user_id
          WHERE e.tenant_id = $1 AND e.branch_id = $2
          ORDER BY u.display_name`,
        [tenantId, branchId],
      ),
      client.query(
        `SELECT customer_id, customer_no, full_name, customer_type, status, mobile, email
           FROM banking.customers
          WHERE tenant_id = $1 AND primary_branch_id = $2 AND is_synthetic = false
          ORDER BY created_at DESC LIMIT 50`,
        [tenantId, branchId],
      ),
      client.query(
        `SELECT a.id, a.account_number, a.status, a.ledger_balance_paise, c.customer_no, c.full_name, p.name AS product_name
           FROM public.bank_accounts a
           LEFT JOIN banking.customers c ON c.tenant_id = a.tenant_id AND c.customer_id = a.customer_id
           LEFT JOIN public.banking_products p ON p.tenant_id = a.tenant_id AND p.id = a.product_id
          WHERE a.tenant_id = $1 AND a.home_branch_id = $2
          ORDER BY a.opened_at DESC LIMIT 50`,
        [tenantId, branchId],
      ),
      client.query<{ posted_at: Date; journal_count: string; debit_paise: string; credit_paise: string }>(
        `SELECT date_trunc('day', j.posted_at) AS posted_at,
                count(DISTINCT j.id) AS journal_count,
                COALESCE(sum(l.debit_paise), 0) AS debit_paise,
                COALESCE(sum(l.credit_paise), 0) AS credit_paise
           FROM public.journal_entries j
           LEFT JOIN public.journal_lines l ON l.tenant_id = j.tenant_id AND l.journal_id = j.id
          WHERE j.tenant_id = $1 AND j.branch_id = $2 AND j.status = 'POSTED'
          GROUP BY 1 ORDER BY 1 DESC LIMIT 30`,
        [tenantId, branchId],
      ),
      client.query(
        `SELECT event_id, action, entity_type, entity_id, payload_json, created_at
           FROM banking.audit_events
          WHERE tenant_id = $1
            AND (payload_json->>'branchId' = $2
              OR payload_json->>'fromBranchId' = $2
              OR payload_json->>'toBranchId' = $2
              OR (entity_type = 'BRANCH' AND entity_id = $2))
          ORDER BY created_at DESC LIMIT 50`,
        [tenantId, branchId],
      ),
    ]);

    return {
      branch: mapBranch(branch.rows[0]),
      employees: employees.rows,
      customers: customers.rows,
      accounts: accounts.rows,
      performance: performance.rows.map((r) => ({
        date: r.posted_at.toISOString().slice(0, 10),
        journalCount: Number(r.journal_count),
        debitPaise: Number(r.debit_paise),
        creditPaise: Number(r.credit_paise),
      })),
      activity: activity.rows.map((r) => ({
        id: r.event_id,
        action: r.action,
        entityType: r.entity_type,
        entityId: r.entity_id,
        payload: r.payload_json,
        createdAt: r.created_at.toISOString(),
      })),
    };
  });
}

export async function createBranch(
  tenantId: string,
  actorInput: { userId?: string | null; displayName?: string; email?: string },
  input: BranchInput,
) {
  const actor = auditActor(actorInput);
  return withTenant(tenantId, async (client) => {
    const duplicate = await client.query(
      `SELECT 1 FROM banking.branches
        WHERE tenant_id = $1 AND (upper(branch_code) = upper($2) OR upper(ifsc) = upper($3))`,
      [tenantId, input.branchCode, input.ifsc],
    );
    if (duplicate.rowCount) {
      throw new BranchServiceError(409, "BRANCH_DUPLICATE", "Branch code or IFSC already exists for this bank.");
    }
    const { managerName, managerUserId } = await resolveManager(client, tenantId, input);
    const created = await client.query<BranchRow>(
      `INSERT INTO banking.branches
         (tenant_id, branch_code, ifsc, name, address, city, state, pin_code, contact_phone,
          contact_email, opening_date, manager_name, manager_user_id, status)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,COALESCE($11::date, CURRENT_DATE),$12,$13,$14)
       RETURNING *`,
      [
        tenantId,
        input.branchCode.toUpperCase(),
        input.ifsc.toUpperCase(),
        input.name,
        input.address ?? null,
        input.city,
        input.state ?? null,
        input.pinCode ?? null,
        input.contactPhone ?? null,
        input.contactEmail ?? null,
        input.openingDate ?? null,
        managerName,
        managerUserId,
        input.status ?? "ACTIVE",
      ],
    );
    await writeAuditEvent(client, tenantId, actor, "BRANCH.CREATED", "BRANCH", created.rows[0].branch_code, {
      branchId: created.rows[0].branch_id,
      ifsc: created.rows[0].ifsc,
      city: created.rows[0].city,
      status: created.rows[0].status,
    });
    return mapBranch(created.rows[0]);
  });
}

export async function updateBranch(
  tenantId: string,
  actorInput: { userId?: string | null; displayName?: string; email?: string },
  branchId: string,
  input: Partial<BranchInput>,
) {
  const actor: AuditActor = auditActor(actorInput);
  return withTenant(tenantId, async (client) => {
    const existing = await client.query<BranchRow>(`SELECT * FROM banking.branches WHERE tenant_id = $1 AND branch_id = $2`, [
      tenantId,
      branchId,
    ]);
    if (!existing.rows[0]) throw new BranchServiceError(404, "BRANCH_NOT_FOUND", "Branch not found for this bank.");
    if (input.branchCode || input.ifsc) {
      const dup = await client.query(
        `SELECT 1 FROM banking.branches
          WHERE tenant_id = $1 AND branch_id <> $2
            AND (upper(branch_code) = upper(COALESCE($3, branch_code)) OR upper(ifsc) = upper(COALESCE($4, ifsc)))`,
        [tenantId, branchId, input.branchCode ?? null, input.ifsc ?? null],
      );
      if (dup.rowCount) {
        throw new BranchServiceError(409, "BRANCH_DUPLICATE", "Branch code or IFSC already exists for this bank.");
      }
    }
    const { managerName, managerUserId } = await resolveManager(client, tenantId, input);
    const sets: string[] = [];
    const values: unknown[] = [];
    const add = (col: string, val: unknown) => {
      values.push(val);
      sets.push(`${col} = $${values.length}`);
    };
    if (input.name !== undefined) add("name", input.name);
    if (input.branchCode !== undefined) add("branch_code", input.branchCode.toUpperCase());
    if (input.ifsc !== undefined) add("ifsc", input.ifsc.toUpperCase());
    if (input.address !== undefined) add("address", input.address);
    if (input.city !== undefined) add("city", input.city);
    if (input.state !== undefined) add("state", input.state);
    if (input.pinCode !== undefined) add("pin_code", input.pinCode);
    if (input.contactPhone !== undefined) add("contact_phone", input.contactPhone);
    if (input.contactEmail !== undefined) add("contact_email", input.contactEmail);
    if (input.openingDate !== undefined) add("opening_date", input.openingDate);
    if (input.status !== undefined) add("status", input.status);
    if (managerName !== undefined) add("manager_name", managerName);
    if (managerUserId !== undefined) add("manager_user_id", managerUserId);
    if (!sets.length) throw new BranchServiceError(400, "NO_CHANGES", "Provide at least one field to update.");
    add("updated_at", new Date());
    values.push(tenantId, branchId);
    const result = await client.query<BranchRow>(
      `UPDATE banking.branches SET ${sets.join(", ")}
        WHERE tenant_id = $${values.length - 1} AND branch_id = $${values.length}
        RETURNING *`,
      values,
    );
    await writeAuditEvent(client, tenantId, actor, "BRANCH.UPDATED", "BRANCH", result.rows[0].branch_code, {
      branchId,
      fields: Object.keys(input),
    });
    return mapBranch(result.rows[0]);
  });
}

export async function setBranchStatus(
  tenantId: string,
  actorInput: { userId?: string | null; displayName?: string; email?: string },
  branchId: string,
  status: "DRAFT" | "ACTIVE" | "SUSPENDED" | "CLOSED",
) {
  return updateBranch(tenantId, actorInput, branchId, { status });
}

export async function assignBranchManager(
  tenantId: string,
  actorInput: { userId?: string | null; displayName?: string; email?: string },
  branchId: string,
  input: { managerName?: string; managerUserId?: string },
) {
  if (!input.managerName && !input.managerUserId) {
    throw new BranchServiceError(400, "MANAGER_REQUIRED", "Select an employee or enter a manager name.");
  }
  return updateBranch(tenantId, actorInput, branchId, input);
}
