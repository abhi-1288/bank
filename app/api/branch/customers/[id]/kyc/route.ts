import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { authorizeApi } from "@/lib/auth/access";
import { BranchScopeError, submitCustomerKyc, WorkflowError } from "@/lib/banking/customer-accounts";
import { badRequest, problem, validationErrors } from "@/lib/http/problem";
import { serviceErrorResponse } from "@/lib/http/service-error";
import { uuidSchema } from "@/lib/validation";

type Context = { params: Promise<{ id: string }> };

const submitKycSchema = z.object({
  note: z.string().trim().max(400).optional(),
});

export async function POST(request: NextRequest, context: Context) {
  const auth = await authorizeApi(request, ["tenant.customer.create", "tenant.customer.update"]);
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const parsedId = uuidSchema.safeParse(id);
  if (!parsedId.success) return badRequest("Invalid customer id.");

  const body = await request.json().catch(() => ({}));
  const parsed = submitKycSchema.safeParse(body);
  if (!parsed.success) {
    return badRequest("Invalid KYC submission.", validationErrors(parsed.error.issues));
  }

  try {
    const result = await submitCustomerKyc(auth.session, parsedId.data, parsed.data.note);
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof WorkflowError || error instanceof BranchScopeError) {
      return problem(error.status, error.code, "KYC submission failed", error.message);
    }
    return serviceErrorResponse(error, "Unable to submit KYC");
  }
}
