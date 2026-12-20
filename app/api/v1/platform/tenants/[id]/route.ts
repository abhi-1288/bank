import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { authorizeApi } from "@/lib/auth/access";
import { queryOne } from "@/lib/db/pool";
import { writePlatformAudit } from "@/lib/audit/audit";
import { badRequest, notFound } from "@/lib/http/problem";
import { tenantStatusSchema, uuidSchema } from "@/lib/validation";

const patchSchema = z.object({ status: tenantStatusSchema }).strict();

export async function GET(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const auth = await authorizeApi(request, "platform.tenant.read");
  if (auth.error) return auth.error;
  const { id } = await context.params;
  if (!uuidSchema.safeParse(id).success) return badRequest("Tenant id must be a UUID.");
  const tenant = await queryOne("SELECT * FROM platform.tenants WHERE tenant_id = $1", [id]);
  if (!tenant) return notFound("Tenant not found.");
  return NextResponse.json({ tenant });
}

export async function PATCH(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const auth = await authorizeApi(request, "platform.tenant.update");
  if (auth.error) return auth.error;
  const { id } = await context.params;
  if (!uuidSchema.safeParse(id).success) return badRequest("Tenant id must be a UUID.");
  const body = await request.json().catch(() => null);
  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) return badRequest("Only status can be updated here.", validationErrorsLocal(parsed.error.issues));

  const result = await queryOne(
    `UPDATE platform.tenants SET status = $2, updated_at = now() WHERE tenant_id = $1 RETURNING *`,
    [id, parsed.data.status],
  );
  if (!result) return notFound("Tenant not found.");
  await writePlatformAudit({
    actorId: auth.session.platformUserId,
    actorType: "PLATFORM_USER",
    action: "PLATFORM.TENANT.STATUS_CHANGED",
    entityType: "TENANT",
    entityId: id,
    payload: { status: parsed.data.status },
  });
  return NextResponse.json({ tenant: result });
}

function validationErrorsLocal(issues: Array<{ path: PropertyKey[]; message: string }>) {
  return issues.map((issue) => ({ field: issue.path.join(".") || "body", message: issue.message }));
}
