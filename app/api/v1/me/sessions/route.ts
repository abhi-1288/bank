import { NextRequest, NextResponse } from "next/server";
import { authorizeApi } from "@/lib/auth/access";
import { listSessions } from "@/lib/auth/session";

export async function GET(request: NextRequest) {
  const auth = await authorizeApi(request);
  if (auth.error) return auth.error;
  const sessions = await listSessions(auth.session);
  return NextResponse.json({ items: sessions });
}
