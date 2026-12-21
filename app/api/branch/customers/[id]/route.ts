import { NextRequest, NextResponse } from "next/server";
import { authorizeApi } from "@/lib/auth/access";
import { z } from "zod";
import { updateCustomerIdentity } from "@/lib/identity/manage";

const customerUpdateSchema = z.object({
  fullName: z.string().trim().min(2).max(120).optional(),
  email: z.string().trim().toLowerCase().email().max(254).optional(),
  loginEnabled: z.boolean().optional(),
});

export async function GET(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const auth = await authorizeApi(request);
  if (auth.error) return auth.error;
  return NextResponse.json({ error: "NOT_IMPLEMENTED" }, { status: 501 });
}

export async function PUT(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const auth = await authorizeApi(request);
  if (auth.error) return auth.error;
  const { id } = await context.params;
  const body = await request.json();
  const result = customerUpdateSchema.safeParse(body);
  if (!result.success) {
    return NextResponse.json(
      { error: "VALIDATION_FAILED", issues: result.error.issues },
      { status: 400 }
    );
  }
  const updated = await updateCustomerIdentity(auth.session, id, result.data);
  return NextResponse.json({ ok: true, customer: updated.customer });
}

export async function PATCH(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const auth = await authorizeApi(request);
  if (auth.error) return auth.error;
  const { id } = await context.params;
  const body = await request.json();
  // Could add customer transfer, status change, etc.
  return NextResponse.json({ error: "NOT_IMPLEMENTED" }, { status: 501 });
}