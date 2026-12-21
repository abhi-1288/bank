import { NextRequest, NextResponse } from "next/server";
import { authorizeApi } from "@/lib/auth/access";
import { z } from "zod";
import { updateEmployeeIdentity, transferEmployeeIdentity, promoteEmployeeIdentity, listEmployeeTransfers } from "@/lib/identity/manage";
import { employeeUpdateSchema, employeeTransferSchema, employeePromotionSchema, employeeStatusSchema, resourceIdSchema } from "@/lib/validation";

export async function GET(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const auth = await authorizeApi(request);
  if (auth.error) return auth.error;
  const { id } = await context.params;
  const employees = await listEmployeeTransfers(auth.session, id);
  return NextResponse.json({ id, transfers: employees });
}

export async function PUT(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const auth = await authorizeApi(request);
  if (auth.error) return auth.error;
  const { id } = await context.params;
  const body = await request.json();
  const result = employeeUpdateSchema.safeParse(body);
  if (!result.success) {
    return NextResponse.json(
      { error: "VALIDATION_FAILED", issues: result.error.issues },
      { status: 400 }
    );
  }
  const { fullName, email, roleCode, branchId, department, designation, status } = result.data;
  const updated = await updateEmployeeIdentity(auth.session, id, { fullName, email, roleCode, branchId, department, designation, status });
  return NextResponse.json({ ok: true, employee: updated.employee });
}

export async function DELETE(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const auth = await authorizeApi(request);
  if (auth.error) return auth.error;
  const { id } = await context.params;
  return NextResponse.json({ error: "NOT_IMPLEMENTED" }, { status: 501 });
}

export async function PATCH(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const auth = await authorizeApi(request);
  if (auth.error) return auth.error;
  const { id } = await context.params;
  const body = await request.json();
  const result = employeeTransferSchema.safeParse(body);
  if (result.success) {
    const { toBranchId, reason } = result.data;
    const transferred = await transferEmployeeIdentity(auth.session, id, { toBranchId, reason });
    return NextResponse.json({ ok: true, employee: transferred.employee, transfer: transferred.transfer });
  }
  const result2 = employeePromotionSchema.safeParse(body);
  if (result2.success) {
    const { toDesignation, toRoleCode, reason } = result2.data;
    const promoted = await promoteEmployeeIdentity(auth.session, id, { toDesignation, toRoleCode, reason });
    return NextResponse.json({ ok: true, employee: promoted.employee, promotion: promoted.promotion });
  }
  return NextResponse.json({ error: "VALIDATION_FAILED" }, { status: 400 });
}