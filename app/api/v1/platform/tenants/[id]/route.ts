import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { authorizeApi } from "@/lib/auth/access";
import { query } from "@/lib/db/pool";
import { badRequest, notFound, validationErrors } from "@/lib/http/problem";
import { serviceErrorResponse } from "@/lib/http/service-error";
import { tenantStatusSchema, uuidSchema } from "@/lib/validation";

const updateTenantSchema = z.object({
  status: tenantStatusSchema,
});

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await authorizeApi(request, "platform.tenant.update");
  if (auth.error) return auth.error;

  const { id } = await context.params;
  if (!uuidSchema.safeParse(id).success) {
    return badRequest("Invalid tenant ID format.");
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return badRequest("Request body must be valid JSON.");
  }
  const parsed = updateTenantSchema.safeParse(body);
  if (!parsed.success) {
    return badRequest("Invalid tenant status payload.", validationErrors(parsed.error.issues));
  }

  try {
    const updated = await query<{
      tenant_id: string;
      tenant_code: string;
      display_name: string;
      status: string;
    }>(
      `UPDATE platform.tenants
          SET status = $2
        WHERE tenant_id = $1
        RETURNING tenant_id, tenant_code, display_name, status`,
      [id, parsed.data.status],
    );
    if (!updated.rows[0]) {
      return notFound("Tenant bank not found.");
    }
    return NextResponse.json({
      ok: true,
      tenant: {
        id: updated.rows[0].tenant_id,
        tenantCode: updated.rows[0].tenant_code,
        displayName: updated.rows[0].display_name,
        status: updated.rows[0].status,
      },
    });
  } catch (error) {
    return serviceErrorResponse(error, "Unable to update tenant status");
  }
}
