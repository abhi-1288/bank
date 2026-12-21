import { NextRequest, NextResponse } from "next/server";
import { authorizeApi } from "@/lib/auth/access";
import { revokeOtherSessions } from "@/lib/auth/session";

export async function POST(request: NextRequest) {
  const auth = await authorizeApi(request);
  if (auth.error) return auth.error;
  const revoked = await revokeOtherSessions(auth.session);
  return NextResponse.json({ ok: true, revoked });
}
