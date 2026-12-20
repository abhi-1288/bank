import { NextRequest, NextResponse } from "next/server";
import { getPublicBankBranches } from "@/lib/bank-engine/store";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ code: string }> },
) {
  const { code } = await context.params;
  const info = getPublicBankBranches(code);
  if (!info) {
    return NextResponse.json(
      { found: false, bankCode: code.toUpperCase(), displayName: null, branches: [] },
      { status: 404 },
    );
  }
  return NextResponse.json({ found: true, ...info });
}
