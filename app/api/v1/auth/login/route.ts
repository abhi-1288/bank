import { NextRequest, NextResponse } from "next/server";
import { normalizeAuthIdentifier } from "@/lib/auth/identifier";
import { authenticate, LoginError } from "@/lib/auth/login";
import { applySessionCookie } from "@/lib/auth/session";
import { isDbUnavailableError, queryOne } from "@/lib/db/pool";
import { badRequest, problem, validationErrors } from "@/lib/http/problem";
import { loginSchema } from "@/lib/validation";
import type { Portal } from "@/lib/rbac/permissions";

const REDIRECTS: Record<Portal, string> = {
  PLATFORM: "/platform",
  BANK_ADMIN: "/bank-admin",
  HEAD_OFFICE: "/head-office",
  BRANCH: "/branch",
  CUSTOMER: "/customer",
};

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null);
  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) return badRequest("Login details are invalid.", validationErrors(parsed.error.issues));

  const loginIdentifier =
    parsed.data.portal === "CUSTOMER"
      ? parsed.data.accountNumber ?? parsed.data.identifier ?? parsed.data.email ?? ""
      : parsed.data.identifier ?? parsed.data.email ?? "";
  const normalized = parsed.data.portal === "CUSTOMER" && parsed.data.accountNumber
    ? { value: parsed.data.accountNumber, kind: "email" as const }
    : normalizeAuthIdentifier(loginIdentifier);
  if (!normalized) {
    return badRequest("Enter a valid email address or 10–15 digit mobile number.");
  }

  try {
    const result = await authenticate({
      email: normalized.value,
      password: parsed.data.password,
      portal: parsed.data.portal,
      tenantCode: parsed.data.tenantCode,
      accountNumber: parsed.data.accountNumber,
      ip: request.headers.get("x-forwarded-for")?.split(",")[0]?.trim(),
      userAgent: request.headers.get("user-agent") ?? undefined,
    });
    const onboarding = result.portal === "PLATFORM"
      ? await queryOne<{ complete: boolean }>(
          `SELECT EXISTS(
             SELECT 1 FROM platform.tenant_configs
              WHERE config_key = 'owner.platform_user_id'
                AND config_value_json ->> 'platformUserId' = $1
           ) AS complete`,
          [result.platformUserId],
        )
      : null;
    const response = NextResponse.json({
      redirectTo: result.portal === "PLATFORM" && !onboarding?.complete ? "/bank-admin/setup" : REDIRECTS[result.portal],
      displayName: result.displayName,
      tenantCode: result.tenantCode,
      portal: result.portal,
    });
    applySessionCookie(response, result.cookie);
    return response;
  } catch (error) {
    if (error instanceof LoginError) {
      const title =
        error.status === 401
          ? "Invalid credentials"
          : error.status === 403
            ? "Portal access not allowed"
            : "Login failed";
      return problem(error.status, error.code, title, error.message);
    }
    if (isDbUnavailableError(error)) {
      return problem(
        503,
        "DATABASE_UNAVAILABLE",
        "Sign in unavailable",
        "Persistent sign-in requires a reachable PostgreSQL database.",
      );
    }
    throw error;
  }
}
