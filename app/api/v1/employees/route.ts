import { NextRequest, NextResponse } from "next/server";
import { authorizeApi } from "@/lib/auth/access";
import { createBankingSession } from "@/lib/auth/session";
import { createEmployeeIdentity } from "@/lib/identity/create";
import { z } from "zod";

const employeeCreateSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  email: z.string().trim().toLowerCase().email().max(254),
  roleCode: z.string().trim().min(2).max(64).default("Teller"),
  branchId: z.string().uuid().optional(),
  department: z.string().trim().min(2).max(120).optional(),
  designation: z.string().trim().min(2).max(160).optional(),
  password: z.string().min(8).max(200),
});

export async function GET(request: NextRequest) {
  const auth = await authorizeApi(request);
  if (auth.error) return auth.error;
  // For now, return empty - employee list would use identity/manage in full impl
  return NextResponse.json({ items: [] });
}

export async function POST(request: NextRequest) {
  const auth = await authorizeApi(request);
  if (auth.error) return auth.error;
  const body = await request.json();
  const result = employeeCreateSchema.safeParse(body);
  if (!result.success) {
    return NextResponse.json(
      { error: "VALIDATION_FAILED", issues: result.error.issues },
      { status: 400 }
    );
  }
  const { fullName, email, roleCode, branchId, department, designation, password } = result.data;
  // Build device context from available session info
  const deviceLabel = auth.session.deviceLabel ?? auth.session.userAgent?.slice(0, 120) ?? "Web Browser";
  const cookie = await createBankingSession({
    tenantId: auth.session.tenantId!,
    userId: auth.session.userId!,
    portal: auth.session.portal,
    ip: auth.session.ip,
    userAgent: auth.session.userAgent,
    deviceLabel,
  });
  await createEmployeeIdentity(auth.session, {
    fullName,
    email,
    roleCode,
    branchId,
    department,
    designation,
    password,
    actorName: auth.session.displayName || auth.session.email || "Unknown",
    tenantId: auth.session.tenantId!,
  });
  return NextResponse.json({ ok: true, session: cookie }, { status: 201 });
}