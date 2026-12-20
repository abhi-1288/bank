import { NextRequest, NextResponse } from "next/server";
import { authorizeApi } from "@/lib/auth/access";
import { query } from "@/lib/db/pool";
import { provisionTenant } from "@/lib/tenant/provision";
import { badRequest, conflict, validationErrors } from "@/lib/http/problem";
import { tenantCreateSchema } from "@/lib/validation";

export async function GET(request: NextRequest) {
  const auth = await authorizeApi(request, "platform.tenant.read");
  if (auth.error) return auth.error;
  const result = await query(
    `SELECT tenant_id, tenant_code, legal_name, display_name, status, default_currency, timezone, created_at
       FROM platform.tenants ORDER BY created_at DESC LIMIT 100`,
  );
  return NextResponse.json({ items: result.rows });
}

export async function POST(request: NextRequest) {
  const auth = await authorizeApi(request, "platform.tenant.provision");
  if (auth.error) return auth.error;
  const body = await request.json().catch(() => null);
  const parsed = tenantCreateSchema.safeParse(body);
  if (!parsed.success) return badRequest("Tenant payload is invalid.", validationErrors(parsed.error.issues));

  try {
    const tenant = await provisionTenant({ ...parsed.data, actorId: auth.session.platformUserId });
    return NextResponse.json({ tenant }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (message.includes("duplicate") || message.includes("unique")) return conflict("A tenant with this code already exists.");
    throw error;
  }
}
