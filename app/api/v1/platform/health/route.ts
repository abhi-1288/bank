import { NextRequest, NextResponse } from "next/server";
import { authorizeApi } from "@/lib/auth/access";
import { query } from "@/lib/db/pool";

export async function GET(request: NextRequest) {
  const auth = await authorizeApi(request, "platform.health.read");
  if (auth.error) return auth.error;
  const db = await query<{ ok: boolean }>("SELECT true AS ok");
  const tenants = await query<{ count: string }>("SELECT count(*)::text AS count FROM platform.tenants");
  return NextResponse.json({
    status: db.rows[0]?.ok ? "ok" : "degraded",
    tenantCount: Number(tenants.rows[0]?.count ?? 0),
    checkedAt: new Date().toISOString(),
  });
}
