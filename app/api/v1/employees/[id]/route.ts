import { NextRequest, NextResponse } from "next/server";
import { authorizeApi } from "@/lib/auth/access";
import { getEmployeeDetails, promoteEmployee, transferEmployee, updateEmployee } from "@/lib/bank-admin/employees";
import { badRequest, validationErrors } from "@/lib/http/problem";
import { serviceErrorResponse } from "@/lib/http/service-error";
import {
  employeePromotionSchema,
  employeeTransferSchema,
  employeeUpdateSchema,
  uuidSchema,
} from "@/lib/validation";

type Context = { params: Promise<{ id: string }> };

export async function GET(request: NextRequest, context: Context) {
  const auth = await authorizeApi(request, "tenant.employee.read");
  if (auth.error) return auth.error;
  const { id } = await context.params;
  const parsedId = uuidSchema.safeParse(id);
  if (!parsedId.success) return badRequest("Invalid employee id.");
  try {
    const details = await getEmployeeDetails(auth.session.tenantId!, parsedId.data);
    return NextResponse.json({ id: parsedId.data, transfers: details.transfers, employee: details.employee });
  } catch (error) {
    return serviceErrorResponse(error, "Unable to load employee");
  }
}

export async function PUT(request: NextRequest, context: Context) {
  const auth = await authorizeApi(request, "tenant.employee.update");
  if (auth.error) return auth.error;
  const { id } = await context.params;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return badRequest("Request body must be valid JSON.");
  }
  const result = employeeUpdateSchema.safeParse(body);
  if (!result.success) return badRequest("Employee details are invalid.", validationErrors(result.error.issues));
  try {
    const updated = await updateEmployee(auth.session, id, result.data);
    return NextResponse.json({ ok: true, employee: updated.employee });
  } catch (error) {
    return serviceErrorResponse(error, "Unable to update employee");
  }
}

export async function PATCH(request: NextRequest, context: Context) {
  const { id } = await context.params;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return badRequest("Request body must be valid JSON.");
  }
  const transfer = employeeTransferSchema.safeParse(body);
  if (transfer.success) {
    const auth = await authorizeApi(request, "tenant.employee.transfer");
    if (auth.error) return auth.error;
    try {
      const result = await transferEmployee(auth.session, id, transfer.data);
      return NextResponse.json({ ok: true, employee: result.employee, transfer: result.transfer });
    } catch (error) {
      return serviceErrorResponse(error, "Unable to transfer employee");
    }
  }
  const promotion = employeePromotionSchema.safeParse(body);
  if (promotion.success) {
    const auth = await authorizeApi(request, "tenant.employee.promote");
    if (auth.error) return auth.error;
    try {
      const result = await promoteEmployee(auth.session, id, promotion.data);
      return NextResponse.json({ ok: true, employee: result.employee, promotion: result.promotion });
    } catch (error) {
      return serviceErrorResponse(error, "Unable to promote employee");
    }
  }
  return badRequest("Provide valid transfer or promotion details.");
}

export async function DELETE() {
  return badRequest("Employee deletion is not supported. Suspend or terminate the employee instead.");
}
