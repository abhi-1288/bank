import { NextRequest, NextResponse } from "next/server";
import { authorizeApi } from "@/lib/auth/access";

export async function GET(request: NextRequest) {
  const auth = await authorizeApi(request);
  if (auth.error) return auth.error;
  return NextResponse.json({
    roles: auth.session.roleCodes,
    permissions: auth.permissions,
    portal: auth.session.portal,
  });
}
