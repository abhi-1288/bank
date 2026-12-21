import { NextRequest, NextResponse } from "next/server";
import { authorizeApi } from "@/lib/auth/access";
import { getLoginHistory } from "@/lib/auth/login-history";

export async function GET(request: NextRequest) {
  const auth = await authorizeApi(request);
  if (auth.error) return auth.error;
  return NextResponse.json({ items: await getLoginHistory(auth.session) });
}
