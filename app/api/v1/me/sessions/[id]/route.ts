import { NextRequest, NextResponse } from "next/server";
import { authorizeApi } from "@/lib/auth/access";
import { revokeSession } from "@/lib/auth/session";
import { badRequest, notFound } from "@/lib/http/problem";
import { resourceIdSchema } from "@/lib/validation";

export async function DELETE(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const auth = await authorizeApi(request);
  if (auth.error) return auth.error;
  const { id } = await context.params;
  if (!resourceIdSchema.safeParse(id).success) return badRequest("Invalid session id.");
  const revoked = await revokeSession(auth.session, id);
  if (!revoked) return notFound("Session not found or already revoked.");
  return NextResponse.json({ ok: true, sessionId: id });
}
