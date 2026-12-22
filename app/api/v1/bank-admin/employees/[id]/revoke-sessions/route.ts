import { NextRequest, NextResponse } from "next/server";
import { authorizeApi } from "@/lib/auth/access";
import { revokeEmployeeSessions } from "@/lib/bank-admin/employees";
import { badRequest } from "@/lib/http/problem";
import { serviceErrorResponse } from "@/lib/http/service-error";
import { uuidSchema } from "@/lib/validation";

export async function POST(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const auth = await authorizeApi(request, "tenant.employee.update");
  if (auth.error) return auth.error;
  const { id } = await context.params;
  const parsedId = uuidSchema.safeParse(id);
  if (!parsedId.success) return badRequest("Invalid employee id.");
  try {
    const result = await revokeEmployeeSessions(auth.session, parsedId.data);
    return NextResponse.json({ ok: true, ...result });
  } catch (error) {
    return serviceErrorResponse(error, "Unable to revoke employee sessions");
  }
}
