import { NextRequest, NextResponse } from "next/server";
import { authenticate, LoginError } from "@/lib/auth/login";
import { applySessionCookie, createSandboxSession } from "@/lib/auth/session";
import { authenticateSandboxUser } from "@/lib/bank-engine/store";
import { isDbUnavailableError } from "@/lib/db/pool";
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

  const identifier = (parsed.data.identifier ?? parsed.data.email ?? "").trim();
  const accountNumber = (parsed.data.accountNumber ?? "").trim();

  // 1. Authenticate against server-side banking store (bank code + branch + bank secret code + account number / email / mobile)
  const localAuth = authenticateSandboxUser({
    identifier: identifier || undefined,
    accountNumber: accountNumber || undefined,
    password: parsed.data.password,
    portal: parsed.data.portal,
    bankCode: parsed.data.tenantCode,
    branchId: parsed.data.branchId,
    bankSecretCode: parsed.data.bankSecretCode,
  });

  if (localAuth.user) {
    const user = localAuth.user;
    const needsSetup = user.portal === "BANK_ADMIN" && (!user.bankId || !user.onboardingComplete);
    const cookie = createSandboxSession({
      userId: user.id,
      portal: user.portal,
      bankId: user.bankId,
      deviceLabel: request.headers.get("user-agent")?.slice(0, 60) || "Web Browser",
    });
    const response = NextResponse.json({
      redirectTo: needsSetup ? "/bank-admin/setup" : REDIRECTS[user.portal],
      displayName: user.displayName,
      tenantCode: parsed.data.tenantCode ?? null,
      portal: user.portal,
    });
    applySessionCookie(response, cookie);
    return response;
  }

  // 2. If PostgreSQL is configured and user supplied an email, fall back to PostgreSQL auth
  if (identifier.includes("@")) {
    try {
      const result = await authenticate({
        email: identifier.toLowerCase(),
        password: parsed.data.password,
        portal: parsed.data.portal,
        tenantCode: parsed.data.tenantCode,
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
      if (!isDbUnavailableError(error)) {
        throw error;
      }
    }
  }

  return problem(localAuth.status, "INVALID_CREDENTIALS", "Sign in failed", localAuth.error);
}
