import "server-only";
import type { PoolClient } from "pg";
import type { Session } from "@/lib/auth/session";

export class BranchScopeError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = "BranchScopeError";
  }
}

export interface AssignedBranch {
  branchId: string;
  branchCode: string;
  name: string;
  ifsc: string;
  city: string | null;
  status: string;
}

/**
 * Resolves the authenticated employee's assigned branch strictly from PostgreSQL.
 * Never trusts browser-supplied branch IDs.
 */
export async function resolveEmployeeBranch(
  client: PoolClient,
  session: Session,
): Promise<AssignedBranch | null> {
  if (!session.tenantId || !session.userId) return null;
  const res = await client.query<{
    branch_id: string | null;
    branch_code: string | null;
    name: string | null;
    ifsc: string | null;
    city: string | null;
    status: string | null;
  }>(
    `SELECT e.branch_id, b.branch_code, b.name, b.ifsc, b.city, b.status
       FROM banking.employees e
       LEFT JOIN banking.branches b
         ON b.tenant_id = e.tenant_id AND b.branch_id = e.branch_id
      WHERE e.tenant_id = $1 AND e.user_id = $2
      LIMIT 1`,
    [session.tenantId, session.userId],
  );
  const row = res.rows[0];
  if (!row?.branch_id || !row.branch_code || !row.name || !row.ifsc) return null;
  return {
    branchId: row.branch_id,
    branchCode: row.branch_code,
    name: row.name,
    ifsc: row.ifsc,
    city: row.city,
    status: row.status ?? "ACTIVE",
  };
}

/**
 * Returns the enforced branchId filter for BRANCH portal employees, or null for bank-wide portals.
 * Throws 403 if a BRANCH employee has no assigned branch.
 */
export async function requireBranchScope(
  client: PoolClient,
  session: Session,
): Promise<string | null> {
  if (session.portal !== "BRANCH") return null;
  const assigned = await resolveEmployeeBranch(client, session);
  if (!assigned) {
    throw new BranchScopeError(
      403,
      "BRANCH_NOT_ASSIGNED",
      "Your employee account is not assigned to any branch. Contact your Bank Administrator.",
    );
  }
  return assigned.branchId;
}

/** Verifies a BRANCH employee is allowed to access a record owned by targetBranchId. */
export async function assertBranchAccess(
  client: PoolClient,
  session: Session,
  targetBranchId: string | null | undefined,
): Promise<void> {
  const scopeBranchId = await requireBranchScope(client, session);
  if (!scopeBranchId) return;
  if (!targetBranchId || targetBranchId !== scopeBranchId) {
    throw new BranchScopeError(
      403,
      "CROSS_BRANCH_ACCESS_DENIED",
      "You are not authorized to access records belonging to another branch.",
    );
  }
}
