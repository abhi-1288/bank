import { NextRequest, NextResponse } from "next/server";
import { authorizeApi } from "@/lib/auth/access";
import { deleteEmployee, getEmployeeDetails, updateEmployee } from "@/lib/bank-admin/employees";
import { badRequest, forbidden, validationErrors } from "@/lib/http/problem";
import { serviceErrorResponse } from "@/lib/http/service-error";
import { employeeUpdateSchema, uuidSchema } from "@/lib/validation";

type Context = { params: Promise<{ id: string }> };

export async function GET(request: NextRequest, context: Context) {
  const auth = await authorizeApi(request, "tenant.employee.read");
  if (auth.error) return auth.error;
  const { id } = await context.params;
  const parsedId = uuidSchema.safeParse(id);
  if (!parsedId.success) return badRequest("Invalid employee id.");
  if (!auth.session.tenantId) return serviceErrorResponse(new Error("TENANT_REQUIRED"), "Unable to load employee");
  try {
    const details = await getEmployeeDetails(auth.session.tenantId, parsedId.data);
    return NextResponse.json(details);
  } catch (error) {
    return serviceErrorResponse(error, "Unable to load employee details");
  }
}

export async function PATCH(request: NextRequest, context: Context) {
  const auth = await authorizeApi(request, "tenant.employee.update");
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
  const parsed = employeeUpdateSchema.safeParse(body);
  if (!parsed.success) return badRequest("Employee details are invalid.", validationErrors(parsed.error.issues));
  const d = parsed.data;
  if (d.roleCodes && !auth.permissions.includes("tenant.role.manage")) {
    return forbidden("Assigning multiple roles requires tenant.role.manage.");
  }
  try {
    const result = await updateEmployee(auth.session, parsedId.data, {
      ...d,
      mobile: d.mobile === "" ? "" : d.mobile,
      branchId: d.branchId || undefined,
      signatureSerialNo: d.signatureSerialNo || undefined,
    });
    return NextResponse.json({ ok: true, ...result });
  } catch (error) {
    return serviceErrorResponse(error, "Unable to update employee");
  }
}

export async function DELETE(request: NextRequest, context: Context) {
  const auth = await authorizeApi(request, "tenant.employee.update");
  if (auth.error) return auth.error;
  const { id } = await context.params;
  const parsedId = uuidSchema.safeParse(id);
  if (!parsedId.success) return badRequest("Invalid employee id.");
  try {
    const result = await deleteEmployee(auth.session, parsedId.data);
    return NextResponse.json({ ok: true, ...result });
  } catch (error) {
    return serviceErrorResponse(error, "Unable to delete employee");
  }
}
