import { NextRequest, NextResponse } from "next/server";
import { authorizeApi } from "@/lib/auth/access";
import { applySessionCookie, createBankingSession } from "@/lib/auth/session";
import { isDbUnavailableError } from "@/lib/db/pool";
import { badRequest, problem, validationErrors } from "@/lib/http/problem";
import { BankOnboardingError, onboardBank } from "@/lib/tenant/onboard";
import { bankSetupSchema } from "@/lib/validation";

export async function POST(request: NextRequest) {
  const auth = await authorizeApi(request, "platform.tenant.provision");
  if (auth.error) return auth.error;
  if (auth.session.kind !== "PLATFORM" || !auth.session.platformUserId) {
    return problem(403, "OWNER_SESSION_REQUIRED", "Bank setup unavailable", "Sign in with the owner account to complete bank setup.");
  }
  const parsed = bankSetupSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return badRequest("Bank setup details are invalid.", validationErrors(parsed.error.issues));
  try {
    const result = await onboardBank({
      ...parsed.data,
      numberingFormat: parsed.data.numberingFormat ?? {
        branchPrefixDigits: 3,
        productCodeDigits: 2,
        internalPrefix: "00",
        sequenceDigits: 6,
      },
      platformUserId: auth.session.platformUserId,
      ownerName: auth.session.displayName,
      ownerEmail: auth.session.email,
    });
    const cookie = await createBankingSession({
      tenantId: result.bank.id,
      userId: result.owner.userId,
      portal: "BANK_ADMIN",
      ip: request.headers.get("x-forwarded-for")?.split(",")[0]?.trim(),
      userAgent: request.headers.get("user-agent") ?? undefined,
      deviceLabel: "Bank owner onboarding",
    });
    const response = NextResponse.json({ bank: result.bank, branch: result.branch, redirectTo: "/bank-admin" }, { status: 201 });
    applySessionCookie(response, cookie);
    return response;
  } catch (error) {
    if (error instanceof BankOnboardingError) return problem(error.status, error.code, "Bank setup failed", error.message);
    if (isDbUnavailableError(error)) return problem(503, "DATABASE_UNAVAILABLE", "Bank setup unavailable", "PostgreSQL is unavailable.");
    throw error;
  }
}
