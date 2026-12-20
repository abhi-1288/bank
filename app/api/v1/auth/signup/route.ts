import { NextRequest, NextResponse } from "next/server";
import { signupPlatformAdmin } from "@/lib/auth/signup";
import { signupSchema } from "@/lib/validation";
import { isDbUnavailableError } from "@/lib/db/pool";
import { badRequest, problem, validationErrors } from "@/lib/http/problem";
import { applySessionCookie } from "@/lib/auth/session";

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null);
  const parsed = signupSchema.safeParse(body);

  if (!parsed.success) {
    return badRequest("Signup payload is invalid.", validationErrors(parsed.error.issues));
  }

  try {
    const result = await signupPlatformAdmin({
      email: parsed.data.email,
      password: parsed.data.password,
      displayName: parsed.data.displayName,
      ip: request.headers.get("x-forwarded-for")?.split(",")[0]?.trim(),
      userAgent: request.headers.get("user-agent") ?? undefined,
    });

    const response = NextResponse.json({
      redirectTo: "/platform",
      displayName: result.displayName,
      tenantCode: null,
      portal: "PLATFORM",
    });
    applySessionCookie(response, result.cookie);
    return response;
  } catch (error) {
    if (isDbUnavailableError(error)) {
      return problem(
        503,
        "DATABASE_UNAVAILABLE",
        "Database unavailable",
        "PostgreSQL is not reachable in this environment. Configure DATABASE_URL or provision Cloud SQL to enable sign-up.",
      );
    }
    if (error instanceof Error) {
      const code = (error as { code?: string }).code ?? "SIGNUP_FAILED";
      return problem(400, code, "Signup failed", error.message);
    }
    throw error;
  }
}