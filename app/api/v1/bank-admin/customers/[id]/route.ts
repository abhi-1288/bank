import { NextRequest, NextResponse } from "next/server";
import { authorizeApi } from "@/lib/auth/access";
import { BranchScopeError, loadCustomer360, WorkflowError } from "@/lib/banking/customer-accounts";
import { badRequest, problem } from "@/lib/http/problem";
import { serviceErrorResponse } from "@/lib/http/service-error";
import { uuidSchema } from "@/lib/validation";

type Context = { params: Promise<{ id: string }> };

/** Reuses shared loadCustomer360 service (tenant + branch scoped). */
export async function GET(request: NextRequest, context: Context) {
  const auth = await authorizeApi(request, "tenant.customer.read");
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const parsedId = uuidSchema.safeParse(id);
  if (!parsedId.success) return badRequest("Invalid customer id.");

  try {
    const data = await loadCustomer360(auth.session, parsedId.data);
    return NextResponse.json(data);
  } catch (error) {
    if (error instanceof WorkflowError || error instanceof BranchScopeError) {
      return problem(error.status, error.code, "Unable to load customer details", error.message);
    }
    return serviceErrorResponse(error, "Unable to load customer details");
  }
}
