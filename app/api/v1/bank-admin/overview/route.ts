import { NextRequest, NextResponse } from "next/server";
import { authorizeApi } from "@/lib/auth/access";
import { getBankAdminOverview } from "@/lib/bank-admin/overview";
import { serviceErrorResponse } from "@/lib/http/service-error";

export async function GET(request: NextRequest) {
  const auth = await authorizeApi(request, "portal.bank_admin.access");
  if (auth.error) return auth.error;
  if (auth.session.kind !== "BANKING" || !auth.session.tenantId) {
    return serviceErrorResponse(new Error("BANKING_SESSION_REQUIRED"), "Bank admin overview unavailable");
  }
  try {
    const data = await getBankAdminOverview(auth.session.tenantId);
    return NextResponse.json(data);
  } catch (error) {
    return serviceErrorResponse(error, "Unable to load bank overview");
  }
}
