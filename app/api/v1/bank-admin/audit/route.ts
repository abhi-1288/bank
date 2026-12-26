import { NextRequest, NextResponse } from "next/server";
import { authorizeApi } from "@/lib/auth/access";
import { badRequest, serviceErrorResponse } from "@/lib/http/service-error";
import { purgeAuditEventsOlderThan7Days, readAuditLogPage, type AuditRange } from "@/lib/bank-admin/audit";

function parseRange(value: string | null): AuditRange {
  if (value === "7d" || value === "older" || value === "today") return value;
  return "today";
}

export async function GET(request: NextRequest) {
  const auth = await authorizeApi(request, "audit.read");
  if (auth.error) return auth.error;
  const tenantId = auth.session.tenantId;
  if (!tenantId) return serviceErrorResponse(new Error("TENANT_REQUIRED"), "Audit log unavailable");

  const params = request.nextUrl.searchParams;
  const range = parseRange(params.get("range"));
  const page = Math.max(1, Number(params.get("page") ?? 1) || 1);
  const pageSize = Math.min(50, Math.max(5, Number(params.get("pageSize") ?? 15) || 15));
  const offset = (page - 1) * pageSize;
  const actionPrefix = params.get("action")?.trim() || undefined;

  try {
    // Enforce retention: permanently delete events older than 7 days for this tenant.
    const purged = await purgeAuditEventsOlderThan7Days(tenantId);

    const data = await readAuditLogPage(tenantId, {
      limit: pageSize,
      offset,
      range,
      actionPrefix,
    });

    return NextResponse.json({
      ...data,
      range,
      purgedOlderThan7Days: purged.deleted,
      source: "POSTGRESQL",
    });
  } catch (error) {
    return serviceErrorResponse(error, "Unable to load audit log");
  }
}
