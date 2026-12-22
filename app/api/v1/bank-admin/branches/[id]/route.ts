import { NextRequest, NextResponse } from "next/server";
import { authorizeApi } from "@/lib/auth/access";
import { assignBranchManager, getBranchDetails, setBranchStatus, updateBranch } from "@/lib/bank-admin/branches";
import { badRequest, validationErrors } from "@/lib/http/problem";
import { serviceErrorResponse } from "@/lib/http/service-error";
import { branchManagerSchema, branchStatusSchema, branchUpdateSchema, uuidSchema } from "@/lib/validation";

type Context = { params: Promise<{ id: string }> };

export async function GET(request: NextRequest, context: Context) {
  const auth = await authorizeApi(request, "tenant.branch.read");
  if (auth.error) return auth.error;
  const { id } = await context.params;
  const parsedId = uuidSchema.safeParse(id);
  if (!parsedId.success) return badRequest("Invalid branch id.");
  if (!auth.session.tenantId) return serviceErrorResponse(new Error("TENANT_REQUIRED"), "Unable to load branch");
  try {
    const details = await getBranchDetails(auth.session.tenantId, parsedId.data);
    return NextResponse.json(details);
  } catch (error) {
    return serviceErrorResponse(error, "Unable to load branch details");
  }
}

export async function PATCH(request: NextRequest, context: Context) {
  const auth = await authorizeApi(request, "tenant.branch.update");
  if (auth.error) return auth.error;
  const { id } = await context.params;
  const parsedId = uuidSchema.safeParse(id);
  if (!parsedId.success) return badRequest("Invalid branch id.");
  if (!auth.session.tenantId) return serviceErrorResponse(new Error("TENANT_REQUIRED"), "Unable to update branch");
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return badRequest("Request body must be valid JSON.");
  }

  // Dedicated actions for status and manager assignment with tighter schemas.
  const statusPayload = body && typeof body === "object" && "status" in body && Object.keys(body).length === 1
    ? branchStatusSchema.safeParse((body as { status: unknown }).status)
    : null;
  if (statusPayload?.success) {
    try {
      const branch = await setBranchStatus(auth.session.tenantId, auth.session, parsedId.data, statusPayload.data);
      return NextResponse.json({ branch });
    } catch (error) {
      return serviceErrorResponse(error, "Unable to change branch status");
    }
  }
  if (statusPayload && !statusPayload.success) {
    return badRequest("Invalid branch status.", validationErrors(statusPayload.error.issues));
  }

  const managerPayload = body && typeof body === "object" && "managerUserId" in body && Object.keys(body).length <= 2
    ? branchManagerSchema.safeParse(body)
    : null;
  if (managerPayload?.success) {
    try {
      const branch = await assignBranchManager(auth.session.tenantId, auth.session, parsedId.data, {
        managerName: managerPayload.data.managerName || undefined,
        managerUserId: managerPayload.data.managerUserId,
      });
      return NextResponse.json({ branch });
    } catch (error) {
      return serviceErrorResponse(error, "Unable to assign branch manager");
    }
  }
  if (managerPayload && !managerPayload.success) {
    return badRequest("Invalid manager assignment.", validationErrors(managerPayload.error.issues));
  }

  const parsed = branchUpdateSchema.safeParse(body);
  if (!parsed.success) return badRequest("Branch details are invalid.", validationErrors(parsed.error.issues));
  try {
    const branch = await updateBranch(auth.session.tenantId, auth.session, parsedId.data, parsed.data);
    return NextResponse.json({ branch });
  } catch (error) {
    return serviceErrorResponse(error, "Unable to update branch");
  }
}
