import { NextRequest, NextResponse } from "next/server";
import { authorizeApi } from "@/lib/auth/access";
import { transferEmployee } from "@/lib/bank-admin/employees";
import { badRequest, validationErrors } from "@/lib/http/problem";
import { serviceErrorResponse } from "@/lib/http/service-error";
import { employeeTransferSchema, uuidSchema } from "@/lib/validation";

export async function POST(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const auth = await authorizeApi(request, "tenant.employee.transfer");
  if (auth.error) return auth.error;
  const { id } = await context.params;
  const parsedId = uuidSchema.safeParse(id);
  if (!parsedId.success) return badRequest("Invalid employee id.");
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return badRequest("Request body must be valid JSON.");
  }
  const parsed = employeeTransferSchema.safeParse(body);
  if (!parsed.success) return badRequest("Transfer details are invalid.", validationErrors(parsed.error.issues));
  try {
    const result = await transferEmployee(auth.session, parsedId.data, parsed.data);
    return NextResponse.json({ ok: true, ...result });
  } catch (error) {
    return serviceErrorResponse(error, "Unable to transfer employee");
  }
}
