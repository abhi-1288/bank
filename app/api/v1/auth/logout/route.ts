import { NextRequest, NextResponse } from "next/server";
import { clearSessionCookie, getRequestSession, revokeCurrentSession } from "@/lib/auth/session";
import { writePlatformAudit, writeTenantAudit } from "@/lib/audit/audit";

export async function POST(request: NextRequest) {
  const session = await getRequestSession(request);
  if (session) {
    await revokeCurrentSession(session);
    if (session.mode !== "SANDBOX") {
      const audit = {
        actorId: session.userId ?? session.platformUserId,
        actorType: session.kind,
        action: "AUTH.LOGOUT",
      };
      if (session.kind === "PLATFORM") await writePlatformAudit(audit);
      else if (session.tenantId) await writeTenantAudit(session.tenantId, audit);
    }
  }
  const response = NextResponse.json({ ok: true });
  clearSessionCookie(response);
  return response;
}
