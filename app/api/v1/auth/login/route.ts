import { NextRequest, NextResponse } from "next/server";
import { authenticate, LoginError } from "@/lib/auth/login";
import { applySessionCookie } from "@/lib/auth/session";
import { isDbUnavailableError } from "@/lib/db/pool";
import { badRequest, problem, validationErrors } from "@/lib/http/problem";
import { loginSchema } from "@/lib/validation";
import type { Portal } from "@/lib/rbac/permissions";

const REDIRECTS: Record<Portal, string> = {
  PLATFORM: "/platform",
  HEAD_OFFICE: "/head-office",
  BRANCH: "/branch",
  CUSTOMER: "/customer",
};

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null);
  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) return badRequest("Login payload is invalid.", validationErrors(parsed.error.issues));

  try {
    const result = await authenticate({
      ...parsed.data,
      ip: request.headers.get("x-forwarded-for")?.split(",")[0]?.trim(),
      userAgent: request.headers.get("user-agent") ?? undefined,
    });
    const response = NextResponse.json({
      redirectTo: REDIRECTS[result.portal],
      displayName: result.displayName,
      tenantCode: result.tenantCode,
      portal: result.portal,
    });
    applySessionCookie(response, result.cookie);
    return response;
  } catch (error) {
    if (error instanceof LoginError) {
      return problem(error.status, error.code, error.status === 401 ? "Invalid credentials" : "Login failed", error.message);
    }
    if (isDbUnavailableError(error)) {
      return problem(
        503,
        "DATABASE_UNAVAILABLE",
        "Database unavailable",
        "PostgreSQL is not reachable in this environment. Configure DATABASE_URL or provision Cloud SQL to enable sign-in.",
      );
    }
    throw error;
  }
}
