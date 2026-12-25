import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { authorizeApi } from "@/lib/auth/access";
import { BranchScopeError, requireBranchScope } from "@/lib/banking/branch-scope";
import { decideApprovalRequest, WorkflowError } from "@/lib/banking/customer-accounts";
import { withTenant } from "@/lib/db/pool";
import { badRequest, problem, validationErrors } from "@/lib/http/problem";
import { serviceErrorResponse } from "@/lib/http/service-error";

const decisionSchema = z.object({
  approvalId: z.string().uuid(),
  decision: z.enum(["APPROVED", "REJECTED"]),
  comment: z.string().trim().max(400).optional(),
});

export async function GET(request: NextRequest) {
  const auth = await authorizeApi(request, "portal.branch.access");
  if (auth.error) return auth.error;

  const tenantId = auth.session.tenantId;
  if (!tenantId) return serviceErrorResponse(new Error("TENANT_REQUIRED"), "Approvals unavailable");

  const statusFilter = request.nextUrl.searchParams.get("status") || null;
  const actionTypeFilter = request.nextUrl.searchParams.get("actionType") || null;

  try {
    const items = await withTenant(tenantId, async (client) => {
      const scopeBranchId = await requireBranchScope(client, auth.session);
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
        checker_user_id: string | null;
        checker_name: string | null;
        comment: string | null;
        sla_hours: number;
        payload_json: Record<string, unknown> | null;
        created_at: Date;
        decided_at: Date | null;
      }>(
        `SELECT id, branch_id, action_type, title, summary, amount_paise, entity_type, entity_id,
                maker_user_id, maker_name, status, checker_user_id, checker_name, comment,
                sla_hours, payload_json, created_at, decided_at
           FROM public.approval_requests
          WHERE tenant_id = $1
            AND ($2::uuid IS NULL OR branch_id = $2)
            AND ($3::text IS NULL OR status = $3)
            AND ($4::text IS NULL OR action_type = $4)
          ORDER BY CASE WHEN status = 'PENDING' THEN 0 ELSE 1 END, created_at DESC
          LIMIT 100`,
        [tenantId, scopeBranchId, statusFilter, actionTypeFilter],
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
        checkerUserId: r.checker_user_id,
        checkerName: r.checker_name,
        comment: r.comment,
        slaHours: r.sla_hours,
        payload: r.payload_json ?? {},
        isOwnRequest: r.maker_user_id === auth.session.userId,
        createdAt: r.created_at instanceof Date ? r.created_at.toISOString() : String(r.created_at),
        decidedAt: r.decided_at instanceof Date ? r.decided_at.toISOString() : r.decided_at,
      }));
    });
    return NextResponse.json({ items, currentUserId: auth.session.userId ?? null });
  } catch (error) {
    if (error instanceof BranchScopeError) {
      return problem(error.status, error.code, "Access denied", error.message);
    }
    return serviceErrorResponse(error, "Unable to load branch approvals");
  }
}

export async function POST(request: NextRequest) {
  const auth = await authorizeApi(request, [
    "tenant.customer.verify",
    "tenant.account.approve",
    "tenant.transaction.approve",
    "tenant.workflow.manage",
  ]);
  if (auth.error) return auth.error;

  const body = await request.json().catch(() => null);
  const parsed = decisionSchema.safeParse(body);
  if (!parsed.success) {
    return badRequest("Approval decision payload is invalid.", validationErrors(parsed.error.issues));
  }

  try {
    const result = await decideApprovalRequest(auth.session, auth.permissions, parsed.data);
    return NextResponse.json({ ok: true, approval: result.approval });
  } catch (error) {
    if (error instanceof WorkflowError || error instanceof BranchScopeError) {
      return problem(error.status, error.code, "Approval decision failed", error.message);
    }
    return serviceErrorResponse(error, "Unable to process approval decision");
  }
}
