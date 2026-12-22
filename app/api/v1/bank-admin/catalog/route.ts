import { NextRequest, NextResponse } from "next/server";
import { authorizeApi } from "@/lib/auth/access";
import { listBranches } from "@/lib/bank-admin/branches";
import { listOrgCatalog } from "@/lib/tenant/org-catalog";
import { withTenant } from "@/lib/db/pool";
import { PERMISSION_CATALOG } from "@/lib/rbac/permissions";
import { serviceErrorResponse } from "@/lib/http/service-error";

export async function GET(request: NextRequest) {
  const auth = await authorizeApi(request, "portal.bank_admin.access");
  if (auth.error) return auth.error;
  const tenantId = auth.session.tenantId;
  if (auth.session.kind !== "BANKING" || !tenantId) {
    return serviceErrorResponse(new Error("BANKING_SESSION_REQUIRED"), "Bank catalog unavailable");
  }
  try {
    const [branches, catalog] = await Promise.all([
      listBranches(tenantId),
      withTenant(tenantId, (client) => listOrgCatalog(client, tenantId)),
    ]);
    return NextResponse.json({
      branches: branches.map((b) => ({ id: b.id, branchCode: b.branchCode, name: b.name, city: b.city, status: b.status })),
      departments: catalog.departments,
      designations: catalog.designations,
      roles: catalog.roles,
      permissions: Object.entries(PERMISSION_CATALOG).map(([code, description]) => ({ code, description })),
    });
  } catch (error) {
    return serviceErrorResponse(error, "Unable to load bank catalog");
  }
}
