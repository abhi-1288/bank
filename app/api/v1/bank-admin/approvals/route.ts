import { NextRequest, NextResponse } from "next/server";
import { authorizeApi } from "@/lib/auth/access";
import { withTenant } from "@/lib/db/pool";
import { serviceErrorResponse, validationErrors } from "@/lib/http/service-error";
import { queryListSchema } from "@/lib/validation";

export async function GET(request: NextRequest) {
  const auth = await authorizeApi(request, "tenant.workflow.manage");
  if (auth.error) return auth.error;
  const tenantId = auth.session.tenantId;
  if (!tenantId) return serviceErrorResponse(new Error("TENANT_REQUIRED"), "Approval center unavailable");
  try {
    const res = await withTenant(tenantId, async (client) => {
      const rows = await client.query(
        `SELECT id, title, action_type, maker_name, branch_id, amount_paise, status, created_at
           FROM public.approval_requests
          WHERE tenant_id = $1
          ORDER BY created_at DESC LIMIT 50`,
        [tenantId],
      );
      return rows.rows.map((r) => ({
        id: r.id,
        title: r.title,
        actionType: r.action_type,
        makerName: r.maker_name,
        branchId: r.branch_id,
        amountPaise: r.amount_paise,
        status: r.status,
        createdAt: r.created_at.toISOString(),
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
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }
  const { title, actionType } = body as { title: string; actionType: string };
  const branchId = (body as { branchId?: string }).branchId;
  const amountPaise = (body as { amountPaise?: number }).amountPaise;
  const makerName = (body as { makerName?: string }).makerName;
  if (!title || !actionType) {
    return NextResponse.json({ error: "Title and action type are required." }, { status: 400 });
  }
  try {
    const result = await withTenant(tenantId, async (client) => {
      const created = await client.query(
        `INSERT INTO public.approval_requests
           (tenant_id, title, action_type, branch_id, amount_paise, status, maker_name, created_at)
         VALUES ($1,$2,$3,$4,$5,'PENDING',$6,CURRENT_DATE)
         RETURNING *`,
        [tenantId, title, actionType, branchId || null, amountPaise || 0, makerName || "Unknown"],
      );
      return created.rows[0];
    });
    return NextResponse.json({ ok: true, approval: result }, { status: 201 });
  } catch (error) {
    return serviceErrorResponse(error, "Unable to create approval request");
  }
}