import { NextRequest, NextResponse } from "next/server";
import { authorizeApi } from "@/lib/auth/access";
import { createEmployee, listEmployees } from "@/lib/bank-admin/employees";
import { badRequest, validationErrors } from "@/lib/http/problem";
import { serviceErrorResponse } from "@/lib/http/service-error";
import { employeeCreateSchema } from "@/lib/validation";

export async function GET(request: NextRequest) {
  const auth = await authorizeApi(request, "tenant.employee.read");
  if (auth.error) return auth.error;
  try {
    const items = await listEmployees(auth.session.tenantId!, {
      q: request.nextUrl.searchParams.get("q")?.trim() || undefined,
      limit: Number(request.nextUrl.searchParams.get("limit") ?? 100),
    });
    return NextResponse.json({ items });
  } catch (error) {
    return serviceErrorResponse(error, "Unable to list employees");
  }
}

export async function POST(request: NextRequest) {
  const auth = await authorizeApi(request, "tenant.employee.create");
  if (auth.error) return auth.error;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return badRequest("Request body must be valid JSON.");
  }
  const parsed = employeeCreateSchema.safeParse(body);
  if (!parsed.success) {
    return badRequest("Employee details are invalid.", validationErrors(parsed.error.issues));
  }
  const d = parsed.data;
  try {
    const created = await createEmployee(auth.session, {
      fullName: d.fullName,
      email: d.email,
      mobile: d.mobile || undefined,
      branchId: d.branchId || undefined,
      department: d.department || undefined,
      designation: d.designation || undefined,
      roleCode: d.roleCode,
      password: d.password,
      signatureSerialNo: d.signatureSerialNo || undefined,
      joiningDate: d.joiningDate || undefined,
      status: d.status,
    });
    return NextResponse.json({ ok: true, ...created }, { status: 201 });
  } catch (error) {
    return serviceErrorResponse(error, "Unable to create employee");
  }
}
