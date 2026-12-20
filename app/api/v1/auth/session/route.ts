import { NextRequest, NextResponse } from "next/server";
import { authorizeApi } from "@/lib/auth/access";

export async function GET(request: NextRequest) {
  const auth = await authorizeApi(request);
  if (auth.error) return auth.error;
  const { session, permissions } = auth;
  return NextResponse.json({
    kind: session.kind,
    portal: session.portal,
    displayName: session.displayName,
    email: session.email,
    tenantId: session.tenantId,
    tenantCode: session.tenantCode,
    tenantName: session.tenantName,
    userType: session.userType,
    roles: session.roleCodes,
    permissions,
    expiresAt: session.expiresAt.toISOString(),
  });
}
