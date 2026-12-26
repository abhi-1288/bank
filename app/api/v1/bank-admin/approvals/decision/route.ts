import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { authorizeApi } from "@/lib/auth/access";
import { BranchScopeError, decideApprovalRequest, WorkflowError } from "@/lib/banking/customer-accounts";
import { badRequest, problem, validationErrors } from "@/lib/http/problem";
import { serviceErrorResponse } from "@/lib/http/service-error";

const decisionSchema = z.object({
  approvalId: z.string().uuid(),
  decision: z.enum(["APPROVED", "REJECTED"]),
  comment: z.string().trim().max(400).optional(),
});

export async function POST(request: NextRequest) {
  const auth = await authorizeApi(request, "tenant.workflow.manage");
  if (auth.error) return auth.error;

  const body = await request.json().catch(() => null);
  const parsed = decisionSchema.safeParse(body);
  if (!parsed.success) {
    return badRequest("Approval decision payload is invalid.", validationErrors(parsed.error.issues));
  }

  try {
    const outcome = await decideApprovalRequest(auth.session, auth.permissions, parsed.data, {
      allowWorkflowManageOverride: true,
    });
    return NextResponse.json({ ok: true, approval: outcome.approval });
  } catch (error) {
    if (error instanceof WorkflowError || error instanceof BranchScopeError) {
      return problem(error.status, error.code, "Approval decision failed", error.message);
    }
    return serviceErrorResponse(error, "Unable to process approval decision");
  }
}
