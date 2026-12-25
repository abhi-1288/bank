import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { randomUUID } from "node:crypto";
import { authorizeApi } from "@/lib/auth/access";
import { withTenant } from "@/lib/db/pool";
<<<<<<< HEAD
import { serviceErrorResponse, validationErrors } from "@/lib/http/service-error";
import { queryListSchema } from "@/lib/validation";
=======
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
>>>>>>> 4fc2fb3e3a9c979f2c2d9540a0f9fb697698b9a6

export async function GET(request: NextRequest) {
  const auth = await authorizeApi(request, "tenant.workflow.manage");
  if (auth.error) return auth.error;
  const tenantId = auth.session.tenantId;
  if (!tenantId) return serviceErrorResponse(new Error("TENANT_REQUIRED"), "Approval center unavailable");
  try {
    const res = await withTenant(tenantId, async (client) => {
      const rows = await client.query<{
        id: string;
        title: string;
        action_type: string;
        entity_type: string;
        entity_id: string;
        maker_name: string | null;
        branch_id: string | null;
        amount_paise: string | null;
        status: string;
        created_at: Date;
      }>(
        `SELECT id, title, action_type, entity_type, entity_id, maker_name, branch_id, amount_paise, status, created_at
           FROM public.approval_requests
          WHERE tenant_id = $1
          ORDER BY created_at DESC LIMIT 50`,
        [tenantId],
      );
      return rows.rows.map((r) => ({
        id: r.id,
        title: r.title,
        actionType: r.action_type,
        entityType: r.entity_type,
        entityId: r.entity_id,
        makerName: r.maker_name,
        branchId: r.branch_id,
        amountPaise: r.amount_paise === null ? null : Number(r.amount_paise),
        status: r.status,
        createdAt: r.created_at instanceof Date ? r.created_at.toISOString() : String(r.created_at),
      }));
    });
    return NextResponse.json({ approvals: res });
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
<<<<<<< HEAD
  const { title, actionType } = body as { title: string; actionType: string };
  const branchId = (body as { branchId?: string }).branchId;
  const amountPaise = (body as { amountPaise?: number }).amountPaise;
  const makerName = (body as { makerName?: string }).makerName;
  if (!title || !actionType) {
    return NextResponse.json({ error: "Title and action type are required." }, { status: 400 });
=======
  const parsed = approvalCreateSchema.safeParse(body);
  if (!parsed.success) {
    return badRequest("Approval request payload is invalid.", validationErrors(parsed.error.issues));
>>>>>>> 4fc2fb3e3a9c979f2c2d9540a0f9fb697698b9a6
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