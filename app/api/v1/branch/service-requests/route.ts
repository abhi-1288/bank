import { NextRequest, NextResponse } from "next/server";
import { authorizeApi } from "@/lib/auth/access";
import { auditActor, writeAuditEvent } from "@/lib/bank-admin/audit";
import { assertBranchAccess, BranchScopeError, requireBranchScope } from "@/lib/banking/branch-scope";
import { withTenant } from "@/lib/db/pool";
import { badRequest, notFound, problem, validationErrors } from "@/lib/http/problem";
import { serviceErrorResponse } from "@/lib/http/service-error";
import { hasPermission } from "@/lib/rbac/permissions";
import { serviceRequestActionSchema, serviceRequestUpdateSchema } from "@/lib/validation";

const BRANCH_WORKFLOW_PERMISSIONS = ["portal.branch.access", "tenant.workflow.manage"] as const;

const ACTION_PERMISSIONS: Record<string, readonly string[]> = {
  FORWARD_TO_VERIFY: ["tenant.customer.update", ...BRANCH_WORKFLOW_PERMISSIONS],
  VERIFY: ["tenant.customer.verify", ...BRANCH_WORKFLOW_PERMISSIONS],
  APPROVE: ["tenant.customer.verify", "tenant.transaction.approve", ...BRANCH_WORKFLOW_PERMISSIONS],
  REJECT: ["tenant.customer.update", "tenant.customer.verify", ...BRANCH_WORKFLOW_PERMISSIONS],
};

export async function GET(request: NextRequest) {
  const auth = await authorizeApi(request, "tenant.customer.read");
  if (auth.error) return auth.error;

  const tenantId = auth.session.tenantId;
  if (!tenantId) return serviceErrorResponse(new Error("TENANT_REQUIRED"), "Service requests unavailable");

  const statusFilter = request.nextUrl.searchParams.get("status") || null;
  const customerIdFilter = request.nextUrl.searchParams.get("customerId") || null;

  try {
    const items = await withTenant(tenantId, async (client) => {
      const scopeBranchId = await requireBranchScope(client, auth.session);
      const res = await client.query(
        `SELECT sr.request_id, sr.request_ref, sr.customer_id, sr.account_id, sr.branch_id,
                sr.category, sr.subject, sr.description, sr.priority, sr.status, sr.requested_by,
                sr.created_by_name, sr.assigned_to_name, sr.resolution_note,
                sr.forward_note, sr.forwarded_by_name, sr.forwarded_at,
                sr.verification_note, sr.verified_by_name, sr.verified_at,
                sr.approval_note, sr.approved_by_name, sr.approved_at,
                sr.created_at, sr.resolved_at,
                c.customer_no, c.full_name AS customer_name,
                a.account_number
           FROM banking.service_requests sr
           LEFT JOIN banking.customers c ON c.tenant_id = sr.tenant_id AND c.customer_id = sr.customer_id
           LEFT JOIN public.bank_accounts a ON a.tenant_id = sr.tenant_id AND a.id = sr.account_id
          WHERE sr.tenant_id = $1
            AND ($2::uuid IS NULL OR sr.branch_id = $2)
            AND ($3::text IS NULL OR sr.status = $3)
            AND ($4::uuid IS NULL OR sr.customer_id = $4)
          ORDER BY sr.created_at DESC
          LIMIT 100`,
        [tenantId, scopeBranchId, statusFilter, customerIdFilter],
      );
      return res.rows.map((r) => ({
        id: r.request_id,
        requestRef: r.request_ref,
        customerId: r.customer_id,
        customerNo: r.customer_no,
        customerName: r.customer_name,
        accountId: r.account_id,
        accountNumber: r.account_number,
        category: r.category,
        subject: r.subject,
        description: r.description,
        priority: r.priority,
        status: r.status,
        requestedBy: r.requested_by,
        createdByName: r.created_by_name,
        assignedToName: r.assigned_to_name,
        resolutionNote: r.resolution_note,
        forwardNote: r.forward_note,
        forwardedByName: r.forwarded_by_name,
        forwardedAt: r.forwarded_at instanceof Date ? r.forwarded_at.toISOString() : r.forwarded_at,
        verificationNote: r.verification_note,
        verifiedByName: r.verified_by_name,
        verifiedAt: r.verified_at instanceof Date ? r.verified_at.toISOString() : r.verified_at,
        approvalNote: r.approval_note,
        approvedByName: r.approved_by_name,
        approvedAt: r.approved_at instanceof Date ? r.approved_at.toISOString() : r.approved_at,
        createdAt: r.created_at instanceof Date ? r.created_at.toISOString() : String(r.created_at),
        resolvedAt: r.resolved_at instanceof Date ? r.resolved_at.toISOString() : r.resolved_at,
      }));
    });
    return NextResponse.json({ items });
  } catch (error) {
    if (error instanceof BranchScopeError) {
      return problem(error.status, error.code, "Access denied", error.message);
    }
    return serviceErrorResponse(error, "Unable to load service requests");
  }
}

export async function PATCH(request: NextRequest) {
  const auth = await authorizeApi(request, [
    "tenant.customer.update",
    "tenant.customer.verify",
    "tenant.transaction.approve",
    "portal.branch.access",
    "tenant.workflow.manage",
  ]);
  if (auth.error) return auth.error;

  const tenantId = auth.session.tenantId;
  if (!tenantId) return serviceErrorResponse(new Error("TENANT_REQUIRED"), "Unable to update service request");

  const body = await request.json().catch(() => null);
  const actionParsed = serviceRequestActionSchema.safeParse(body);
  const legacyParsed = serviceRequestUpdateSchema.safeParse(body);
  if (!actionParsed.success && !legacyParsed.success) {
    return badRequest("Service request update is invalid.", [
      ...validationErrors(actionParsed.error.issues),
      ...validationErrors(legacyParsed.error.issues),
    ]);
  }

  const action = actionParsed.success ? actionParsed.data.action : null;
  const note = actionParsed.success ? actionParsed.data.note ?? null : null;
  const legacyStatus = legacyParsed.success ? legacyParsed.data.status : null;
  const legacyNote = legacyParsed.success ? legacyParsed.data.resolutionNote ?? null : null;
  const requestId = actionParsed.success
    ? actionParsed.data.requestId
    : legacyParsed.success
      ? legacyParsed.data.requestId
      : "";
  const actor = auditActor(auth.session);

  if (action) {
    const allowed = ACTION_PERMISSIONS[action];
    if (!allowed.some((code) => hasPermission(auth.permissions, code))) {
      return problem(403, "FORBIDDEN", "Access denied", "You do not have permission for this service request action.");
    }
  }

  try {
    const updated = await withTenant(tenantId, async (client) => {
      const existing = await client.query<{
        request_id: string;
        request_ref: string;
        branch_id: string | null;
        status: string;
      }>(
        `SELECT request_id, request_ref, branch_id, status FROM banking.service_requests WHERE tenant_id = $1 AND request_id = $2 LIMIT 1`,
        [tenantId, requestId],
      );
      const current = existing.rows[0];
      if (!current) return null;
      await assertBranchAccess(client, auth.session, current.branch_id);

      let status = legacyStatus;
      let auditAction = "SERVICE_REQUEST.UPDATED";
      let resolutionNote: string | null = legacyNote;
      let resolvedAt = false;
      let forwardedBy: string | null = null;
      let forwardNote: string | null = null;
      let verifiedBy: string | null = null;
      let verificationNote: string | null = null;
      let approvedBy: string | null = null;
      let approvalNote: string | null = null;
      let assignedTo: string | null = null;

      if (action === "FORWARD_TO_VERIFY") {
        if (current.status !== "OPEN" && current.status !== "IN_PROGRESS") {
          throw new BranchScopeError(409, "INVALID_TRANSITION", "Only open service requests can be forwarded for verification.");
        }
        status = "PENDING_VERIFICATION";
        auditAction = "SERVICE_REQUEST.FORWARDED_TO_VERIFY";
        forwardedBy = actor.actorName;
        forwardNote = note;
        assignedTo = "Verification Desk";
      } else if (action === "VERIFY") {
        if (current.status !== "PENDING_VERIFICATION") {
          throw new BranchScopeError(409, "INVALID_TRANSITION", "Forward the request to verification before verifying it.");
        }
        status = "VERIFIED";
        auditAction = "SERVICE_REQUEST.VERIFIED";
        verifiedBy = actor.actorName;
        verificationNote = note;
      } else if (action === "APPROVE") {
        if (current.status !== "VERIFIED" && current.status !== "PENDING_VERIFICATION") {
          throw new BranchScopeError(409, "INVALID_TRANSITION", "Verify the request before approving it.");
        }
        status = "APPROVED";
        auditAction = "SERVICE_REQUEST.APPROVED";
        approvedBy = actor.actorName;
        approvalNote = note;
        resolutionNote = note;
        resolvedAt = true;
      } else if (action === "REJECT") {
        if (["APPROVED", "RESOLVED", "CLOSED", "REJECTED"].includes(current.status)) {
          throw new BranchScopeError(409, "INVALID_TRANSITION", "This service request is already closed.");
        }
        status = "REJECTED";
        auditAction = "SERVICE_REQUEST.REJECTED";
        resolutionNote = note;
        resolvedAt = true;
      } else {
        resolvedAt = ["RESOLVED", "CLOSED", "REJECTED", "APPROVED"].includes(status ?? "");
      }

      const res = await client.query(
        `UPDATE banking.service_requests
            SET status = $3,
                resolution_note = COALESCE($4, resolution_note),
                assigned_to_name = COALESCE($5, assigned_to_name),
                forwarded_by_name = COALESCE($6, forwarded_by_name),
                forwarded_at = CASE WHEN $6::text IS NOT NULL THEN now() ELSE forwarded_at END,
                forward_note = COALESCE($7, forward_note),
                verified_by_name = COALESCE($8, verified_by_name),
                verified_at = CASE WHEN $8::text IS NOT NULL THEN now() ELSE verified_at END,
                verification_note = COALESCE($9, verification_note),
                approved_by_name = COALESCE($10, approved_by_name),
                approved_at = CASE WHEN $10::text IS NOT NULL THEN now() ELSE approved_at END,
                approval_note = COALESCE($11, approval_note),
                resolved_at = CASE WHEN $12::boolean THEN now() ELSE resolved_at END,
                updated_at = now()
          WHERE tenant_id = $1 AND request_id = $2
          RETURNING request_id, request_ref, status, resolution_note, resolved_at`,
        [
          tenantId,
          requestId,
          status,
          resolutionNote,
          assignedTo,
          forwardedBy,
          forwardNote,
          verifiedBy,
          verificationNote,
          approvedBy,
          approvalNote,
          resolvedAt,
        ],
      );

      await writeAuditEvent(
        client,
        tenantId,
        actor,
        auditAction,
        "SERVICE_REQUEST",
        current.request_ref,
        { fromStatus: current.status, toStatus: status, action, note },
      );
      return res.rows[0];
    });

    if (!updated) return notFound("Service request not found.");
    return NextResponse.json({ ok: true, serviceRequest: updated });
  } catch (error) {
    if (error instanceof BranchScopeError) {
      return problem(error.status, error.code, "Access denied", error.message);
    }
    return serviceErrorResponse(error, "Unable to update service request");
  }
}
