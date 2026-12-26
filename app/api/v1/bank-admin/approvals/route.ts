import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { randomUUID } from "node:crypto";
import { authorizeApi } from "@/lib/auth/access";
import { withTenant } from "@/lib/db/pool";
import { auditActor, writeAuditEvent } from "@/lib/bank-admin/audit";
import { badRequest, serviceErrorResponse, validationErrors } from "@/lib/http/service-error";

const approvalCreateSchema = z.object({
  title: z.string().trim().min(3).max(160),
  actionType: z.string().trim().min(2).max(64),
  entityType: z.string().trim().min(2).max(64).default("WORKFLOW"),
  entityId: z.string().trim().min(1).max(120).optional(),
  branchId: z.string().uuid().optional().nullable(),
  amountPaise: z.coerce.number().int().min(0).max(10_000_000_000_000).optional(),
});

export async function GET(request: NextRequest) {
  const auth = await authorizeApi(request, "tenant.workflow.manage");
  if (auth.error) return auth.error;
  const tenantId = auth.session.tenantId;
  if (!tenantId) return serviceErrorResponse(new Error("TENANT_REQUIRED"), "Approval center unavailable");

  const statusFilter = request.nextUrl.searchParams.get("status") || null;
  const actionTypeFilter = request.nextUrl.searchParams.get("actionType") || null;
  const limit = Math.min(250, Math.max(1, Number(request.nextUrl.searchParams.get("limit")) || 100));

  try {
    const result = await withTenant(tenantId, async (client) => {
      const [countsRes, rowsRes] = await Promise.all([
        client.query<{ pending: string; approved: string; rejected: string; overdue: string }>(
          `SELECT
             count(*) FILTER (WHERE ar.status = 'PENDING') AS pending,
             count(*) FILTER (WHERE ar.status = 'APPROVED') AS approved,
             count(*) FILTER (WHERE ar.status = 'REJECTED') AS rejected,
             count(*) FILTER (
               WHERE ar.status = 'PENDING'
                 AND now() > ar.created_at + make_interval(hours => ar.sla_hours)
             ) AS overdue
           FROM public.approval_requests ar
           WHERE ar.tenant_id = $1`,
          [tenantId],
        ),
        client.query<{
          id: string;
          bank_name: string | null;
          branch_id: string | null;
          branch_name: string | null;
          branch_code: string | null;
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
          due_at: Date;
          is_overdue: boolean;
        }>(
          `SELECT ar.id, t.display_name AS bank_name, ar.branch_id, b.name AS branch_name, b.branch_code,
                  ar.action_type, ar.title, ar.summary, ar.amount_paise, ar.entity_type, ar.entity_id,
                  ar.maker_user_id, ar.maker_name, ar.status, ar.checker_user_id, ar.checker_name,
                  ar.comment, ar.sla_hours, ar.payload_json, ar.created_at, ar.decided_at,
                  ar.created_at + make_interval(hours => ar.sla_hours) AS due_at,
                  (ar.status = 'PENDING'
                    AND now() > ar.created_at + make_interval(hours => ar.sla_hours)) AS is_overdue
             FROM public.approval_requests ar
             JOIN platform.tenants t ON t.tenant_id = ar.tenant_id
             LEFT JOIN banking.branches b
               ON b.branch_id = ar.branch_id AND b.tenant_id = ar.tenant_id
            WHERE ar.tenant_id = $1
              AND ($2::text IS NULL OR ar.status = $2)
              AND ($3::text IS NULL OR ar.action_type = $3)
            ORDER BY CASE WHEN ar.status = 'PENDING' THEN 0 ELSE 1 END, ar.created_at DESC
            LIMIT $4`,
          [tenantId, statusFilter, actionTypeFilter, limit],
        ),
      ]);
      const toIso = (value: Date | string | null) =>
        value instanceof Date ? value.toISOString() : value ? String(value) : null;
      const items = rowsRes.rows.map((r) => ({
        id: r.id,
        bankName: r.bank_name,
        branchId: r.branch_id,
        branchName: r.branch_name,
        branchCode: r.branch_code,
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
        dueAt: toIso(r.due_at),
        isOverdue: Boolean(r.is_overdue),
        isOwnRequest: r.maker_user_id === auth.session.userId,
        payload: r.payload_json ?? {},
        createdAt: toIso(r.created_at),
        decidedAt: toIso(r.decided_at),
      }));
      const counts = countsRes.rows[0];
      return {
        items,
        // Keep the legacy `approvals` array for older consumers.
        approvals: items,
        summary: {
          pending: Number(counts.pending),
          approved: Number(counts.approved),
          rejected: Number(counts.rejected),
          overdue: Number(counts.overdue),
          total: Number(counts.pending) + Number(counts.approved) + Number(counts.rejected),
        },
        currentUserId: auth.session.userId ?? null,
      };
    });
    return NextResponse.json(result);
  } catch (error) {
    return serviceErrorResponse(error, "Unable to load approval requests");
  }
}

export async function POST(request: NextRequest) {
  const auth = await authorizeApi(request, "tenant.workflow.manage");
  if (auth.error) return auth.error;
  const tenantId = auth.session.tenantId;
  if (!tenantId) return serviceErrorResponse(new Error("TENANT_REQUIRED"), "Unable to create approval request");

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return badRequest("Request body must be valid JSON.");
  }
  const parsed = approvalCreateSchema.safeParse(body);
  if (!parsed.success) {
    return badRequest("Approval request payload is invalid.", validationErrors(parsed.error.issues));
  }
  const d = parsed.data;
  const actor = auditActor(auth.session);
  const entityId = d.entityId ?? `REQ-${randomUUID().slice(0, 8).toUpperCase()}`;

  try {
    const result = await withTenant(tenantId, async (client) => {
      const created = await client.query<{
        id: string;
        title: string;
        action_type: string;
        entity_type: string;
        entity_id: string;
        status: string;
        amount_paise: string | null;
        created_at: Date;
      }>(
        `INSERT INTO public.approval_requests
           (tenant_id, title, action_type, entity_type, entity_id, branch_id, amount_paise, status, maker_user_id, maker_name)
         VALUES ($1,$2,$3,$4,$5,$6,$7,'PENDING',$8,$9)
         RETURNING id, title, action_type, entity_type, entity_id, status, amount_paise, created_at`,
        [
          tenantId,
          d.title,
          d.actionType,
          d.entityType,
          entityId,
          d.branchId ?? null,
          d.amountPaise ?? 0,
          auth.session.userId,
          actor.actorName,
        ],
      );
      await writeAuditEvent(client, tenantId, actor, "APPROVAL.REQUEST_CREATED", d.entityType, created.rows[0].id, {
        title: d.title,
        actionType: d.actionType,
        amountPaise: d.amountPaise ?? 0,
      });
      return created.rows[0];
    });
    return NextResponse.json({ ok: true, approval: result }, { status: 201 });
  } catch (error) {
    return serviceErrorResponse(error, "Unable to create approval request");
  }
}
