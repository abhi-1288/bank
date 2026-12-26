import { NextRequest, NextResponse } from "next/server";
import { authorizeApi } from "@/lib/auth/access";
import { BranchScopeError, openAccountForCustomer, WorkflowError } from "@/lib/banking/customer-accounts";
import { badRequest, problem, validationErrors } from "@/lib/http/problem";
import { serviceErrorResponse } from "@/lib/http/service-error";
import { accountOpenRequestSchema, uuidSchema } from "@/lib/validation";

type Context = { params: Promise<{ id: string }> };

/** Branch-scoped account opening endpoint reusing shared openAccountForCustomer service. */
export async function POST(request: NextRequest, context: Context) {
  const auth = await authorizeApi(request, "tenant.account.create");
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const parsedCustomerId = uuidSchema.safeParse(id);
  if (!parsedCustomerId.success) return badRequest("Invalid customer id.");

  const body = await request.json().catch(() => null);
  const parsed = accountOpenRequestSchema.safeParse(body);
  if (!parsed.success) {
    return badRequest("Account opening details are invalid.", validationErrors(parsed.error.issues));
  }

  try {
    const result = await openAccountForCustomer(auth.session, {
      customerId: parsedCustomerId.data,
      productId: parsed.data.productId,
      productIds: parsed.data.productIds,
      // Explicitly omit branchId for BRANCH portal staff — server derives it strictly
      branchId: auth.session.portal === "BRANCH" ? undefined : parsed.data.branchId,
      nomineeName: parsed.data.nomineeName || undefined,
      nomineeRelation: parsed.data.nomineeRelation || undefined,
      nomineeDob: parsed.data.nomineeDob || undefined,
      nomineeAddress: parsed.data.nomineeAddress || undefined,
      openingDepositRupees: parsed.data.openingDepositRupees,
      notes: parsed.data.notes || undefined,
      submitForApproval: true,
    });
    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    if (error instanceof WorkflowError || error instanceof BranchScopeError) {
      return problem(error.status, error.code, "Account opening failed", error.message);
    }
    return serviceErrorResponse(error, "Unable to open account for customer");
  }
}
