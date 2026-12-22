import { NextResponse } from "next/server";
import { query } from "@/lib/db/pool";
import { getEnv } from "@/lib/env";

export async function GET() {
  if (!getEnv().DATABASE_URL) {
    return NextResponse.json(
      {
        status: "degraded",
        reason: "DATABASE_URL is not configured; PostgreSQL-backed workflows are unavailable.",
        checkedAt: new Date().toISOString(),
      },
      { status: 503 },
    );
  }

  try {
    await query("SELECT 1");
    return NextResponse.json({ status: "ok", checkedAt: new Date().toISOString() });
  } catch {
    return NextResponse.json({ status: "degraded", checkedAt: new Date().toISOString() }, { status: 503 });
  }
}
