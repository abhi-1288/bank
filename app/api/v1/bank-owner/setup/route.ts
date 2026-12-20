import { NextRequest, NextResponse } from "next/server";
import { authorizeApi } from "@/lib/auth/access";
import { applySessionCookie, createSandboxSession } from "@/lib/auth/session";
import { completeBankOwnerSetup } from "@/lib/bank-engine/store";
import { bankSetupSchema } from "@/lib/validation";
import { badRequest, forbidden, validationErrors } from "@/lib/http/problem";

export async function POST(request: NextRequest) {
  const auth = await authorizeApi(request);
  if (auth.error) return auth.error;
  const { session } = auth;
  if (session.portal !== "BANK_ADMIN" || !session.userId) {
    return forbidden("Only a newly registered Bank Owner can complete bank setup.");
  }

  const body = await request.json().catch(() => null);
  const parsed = bankSetupSchema.safeParse(body);
  if (!parsed.success) {
    return badRequest("Please check the highlighted bank setup fields.", validationErrors(parsed.error.issues));
  }

  try {
    const result = completeBankOwnerSetup({
      userId: session.userId,
      ...parsed.data,
      contactEmail: parsed.data.contactEmail || undefined,
    });

    // Issue a refreshed session cookie linked to the newly created bank & branch
    const cookie = createSandboxSession({
      userId: result.user.id,
      portal: "BANK_ADMIN",
      bankId: result.bank.id,
      deviceLabel: request.headers.get("user-agent")?.slice(0, 60) || "Web Browser",
    });

    const response = NextResponse.json({
      redirectTo: "/bank-admin",
      bank: {
        id: result.bank.id,
        code: result.bank.code,
        displayName: result.bank.displayName,
        ifscPrefix: result.bank.ifscPrefix,
      },
      branch: {
        id: result.branch.id,
        name: result.branch.name,
        branchCode: result.branch.branchCode,
        ifsc: result.branch.ifsc,
      },
    });
    applySessionCookie(response, cookie);
    return response;
  } catch (err) {
    return badRequest(err instanceof Error ? err.message : "Could not complete bank setup.");
  }
}
