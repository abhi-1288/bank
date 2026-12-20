import { NextResponse } from "next/server";
import { query } from "@/lib/db/pool";

export async function GET() {
  try {
    await query("SELECT 1");
    return NextResponse.json({ status: "ok", checkedAt: new Date().toISOString() });
  } catch {
    return NextResponse.json({ status: "degraded", checkedAt: new Date().toISOString() }, { status: 503 });
  }
}
