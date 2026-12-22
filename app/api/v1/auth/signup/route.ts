import { NextRequest, NextResponse } from "next/server";
import { applySessionCookie } from "@/lib/auth/session";
import { SignupError, signupPlatformAdmin } from "@/lib/auth/signup";
import { isDbUnavailableError } from "@/lib/db/pool";
import { badRequest, problem, validationErrors } from "@/lib/http/problem";
import { signupSchema } from "@/lib/validation";

/** Creates the first Platform Admin account. Bank and employee records are
 * provisioned later through their authenticated onboarding workflows. */
export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null);
  const parsed = signupSchema.safeParse(body);
  if (!parsed.success) return badRequest("Signup details are invalid.", validationErrors(parsed.error.issues));

  const identifier = (parsed.data.email ?? parsed.data.identifier ?? "").trim().toLowerCase();
  if (!identifier.includes("@")) {
    return badRequest("PostgreSQL signup requires an email address.");
  }

  try {
    const result = await signupPlatformAdmin({
      email: identifier,
      password: parsed.data.password,
      displayName: parsed.data.displayName,
      ip: request.headers.get("x-forwarded-for")?.split(",")[0]?.trim(),
      userAgent: request.headers.get("user-agent") ?? undefined,
    });
    const response = NextResponse.json({ redirectTo: "/bank-admin/setup", displayName: result.displayName }, { status: 201 });
    applySessionCookie(response, result.cookie);
    return response;
  } catch (error) {
    if (error instanceof SignupError) {
      return problem(error.status, error.code, "Signup failed", error.message);
    }
    if (isDbUnavailableError(error)) {
      return problem(503, "DATABASE_UNAVAILABLE", "Signup unavailable", "Persistent signup requires a reachable PostgreSQL database.");
    }
    throw error;
  }
}
