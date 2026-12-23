import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { authorizeApi } from "@/lib/auth/access";
import { withTenant } from "@/lib/db/pool";
import { assertNotSelfApproval } from "@/lib/rbac/permissions";
import { auditActor, writeAuditEvent } from "@/lib/bank-admin/audit";
import { badRequest, forbidden, notFound, validationErrors } from "@/lib/http/problem";
import { serviceErrorResponse } from "@/lib/http/service-error";

const decisionSchema = z.object({
  approvalId: z.string().uuid(),
  decision: z.enum(["APPROVED", "REJECTED"]),
  comment: z.string().trim().max(400).optional(),
});

export async function GET(request: NextRequest) {
  const auth = await authorizeApi(request, ["tenant.transaction.approve", "tenant.workflow.manage"]);
  if (auth.error) return auth.error;
  const tenantId = auth.session.tenantId;
  if (!tenantId) return serviceErrorResponse(new Error("TENANT_REQUIRED"), "Approvals unavailable");

  const statusFilter = request.nextUrl.searchParams.get("status");

  try {
    const items = await withTenant(tenantId, async (client) => {
      const res = await client.query<{
        id: string;
        branch_id: string | null;
        action_type: string;
        title: string;
        summary: string | null;
        amount_paise: string | null;
        entity_type: string;
        entity_id: string;
        maker_user_id: string;
        maker_name: string;
        status: string;
        checker_name: string | null;
        comment: string | null;
        sla_hours: number;
        created_at: Date;
        decided_at: Date | null;
      }>(
        `SELECT id, branch_id, action_type, title, summary, amount_paise, entity_type, entity_id,
                maker_user_id, maker_name, status, checker_name, comment, sla_hours, created_at, decided_at
           FROM public.approval_requests
          WHERE tenant_id = $1
            AND ($2::text IS NULL OR status = $2)
          ORDER BY CASE WHEN status = 'PENDING' THEN 0 ELSE 1 END, created_at DESC
          LIMIT 100`,
        [tenantId, statusFilter || null],
      );
      return res.rows.map((r) => ({
        id: r.id,
        branchId: r.branch_id,
        actionType: r.action_type,
        title: r.title,
        summary: r.summary,
        amountPaise: r.amount_paise === null ? null : Number(r.amount_paise),
        entityType: r.entity_type,
        entityId: r.entity_id,
        makerUserId: r.maker_user_id,
        makerName: r.maker_name,
        status: r.status,
        checkerName: r.checker_name,
        comment: r.comment,
        slaHours: r.sla_hours,
        createdAt: r.created_at instanceof Date ? r.created_at.toISOString() : String(r.created_at),
        decidedAt: r.decided_at instanceof Date ? r.decided_at.toISOString() : r.decided_at,
      }));
    });
    return NextResponse.json({ items });
  } catch (error) {
    return serviceErrorResponse(error, "Unable to load approvals");
  }
}

export async function POST(request: NextRequest) {
  const auth = await authorizeApi(request, ["tenant.transaction.approve", "tenant.workflow.manage"]);
  if (auth.error) return auth.error;
  const tenantId = auth.session.tenantId;
  if (!tenantId) return serviceErrorResponse(new Error("TENANT_REQUIRED"), "Approval decision unavailable");

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return badRequest("Request body must be valid JSON.");
  }
  const parsed = decisionSchema.safeParse(body);
  if (!parsed.success) {
    return badRequest("Approval decision payload is invalid.", validationErrors(parsed.error.issues));
  }

  const actor = auditActor(auth.session);
  try {
    const outcome = await withTenant(tenantId, async (client) => {
      const existing = await client.query<{
        id: string;
        status: string;
        maker_user_id: string;
        action_type: string;
        entity_type: string;
        entity_id: string;
      }>(
        `SELECT id, status, maker_user_id, action_type, entity_type, entity_id
           FROM public.approval_requests
          WHERE tenant_id = $1 AND id = $2
          FOR UPDATE`,
        [tenantId, parsed.data.approvalId],
      );
      const row = existing.rows[0];
      if (!row) return { kind: "not_found" as const };
      if (row.status !== "PENDING") return { kind: "already_decided" as const, status: row.status };

      const actorId = auth.session.userId;
      if (!actorId) return { kind: "self_approval" as const };
      try {
        assertNotSelfApproval(actorId, row.maker_user_id, row.action_type);
      } catch {
        return { kind: "self_approval" as const };
      }

      const updated = await client.query<{
        id: string;
        status: string;
        checker_name: string | null;
        decided_at: Date;
      }>(
        `UPDATE public.approval_requests
            SET status = $3,
                checker_user_id = $4,
                checker_name = $5,
                comment = $6,
                decided_at = now()
          WHERE tenant_id = $1 AND id = $2
          RETURNING id, status, checker_name, decided_at`,
        [
          tenantId,
          row.id,
          parsed.data.decision,
          auth.session.userId,
          actor.actorName,
          parsed.data.comment ?? null,
        ],
      );

      await writeAuditEvent(
        client,
        tenantId,
        actor,
        parsed.data.decision === "APPROVED" ? "APPROVAL.APPROVED" : "APPROVAL.REJECTED",
        row.entity_type,
        row.id,
        { actionType: row.action_type, comment: parsed.data.comment ?? null },
      );

      return { kind: "ok" as const, approval: updated.rows[0] };
    });

    if (outcome.kind === "not_found") return notFound("Approval request not found.");
    if (outcome.kind === "already_decided") {
      return badRequest(`This request was already ${outcome.status}.`);
    }
    if (outcome.kind === "self_approval") {
      return forbidden("Maker-checker policy violation: you cannot approve or reject your own request.");
    }
    return NextResponse.json({ ok: true, approval: outcome.approval });
  } catch (error) {
    return serviceErrorResponse(error, "Unable to process approval decision");
  }
}
