import { NextRequest, NextResponse } from "next/server";
import { authorizeApi } from "@/lib/auth/access";
import { createBranch, listBranches } from "@/lib/bank-admin/branches";
import { badRequest, validationErrors } from "@/lib/http/problem";
import { serviceErrorResponse } from "@/lib/http/service-error";
import { branchCreateSchema } from "@/lib/validation";

export async function GET(request: NextRequest) {
  const auth = await authorizeApi(request, "tenant.branch.read");
  if (auth.error) return auth.error;
  const tenantId = auth.session.tenantId;
  if (!tenantId) return serviceErrorResponse(new Error("TENANT_REQUIRED"), "Unable to list branches");
  try {
    const q = request.nextUrl.searchParams.get("q")?.trim() || undefined;
    const status = request.nextUrl.searchParams.get("status")?.trim() || undefined;
    const items = await listBranches(tenantId, { q, status });
    return NextResponse.json({ items, source: "POSTGRESQL" });
  } catch (error) {
    return serviceErrorResponse(error, "Unable to list branches");
  }
}

export async function POST(request: NextRequest) {
  const auth = await authorizeApi(request, "tenant.branch.create");
  if (auth.error) return auth.error;
  const tenantId = auth.session.tenantId;
  if (!tenantId) return serviceErrorResponse(new Error("TENANT_REQUIRED"), "Unable to create branch");
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return badRequest("Request body must be valid JSON.");
  }
  const parsed = branchCreateSchema.safeParse(body);
  if (!parsed.success) return badRequest("Branch details are invalid.", validationErrors(parsed.error.issues));
  try {
    const branch = await createBranch(tenantId, auth.session, {
      ...parsed.data,
      address: parsed.data.address || undefined,
      state: parsed.data.state || undefined,
      pinCode: parsed.data.pinCode || undefined,
      contactPhone: parsed.data.contactPhone || undefined,
      contactEmail: parsed.data.contactEmail || undefined,
      openingDate: parsed.data.openingDate || undefined,
      managerName: parsed.data.managerName || undefined,
    });
    return NextResponse.json({ branch }, { status: 201 });
  } catch (error) {
    return serviceErrorResponse(error, "Unable to create branch");
  }
}
