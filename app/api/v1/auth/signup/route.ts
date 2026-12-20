import { NextRequest, NextResponse } from "next/server";
import { applySessionCookie, createSandboxSession } from "@/lib/auth/session";
import { registerBankOwner } from "@/lib/bank-engine/store";
import { badRequest, problem, validationErrors } from "@/lib/http/problem";
import { signupSchema } from "@/lib/validation";

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null);
  const parsed = signupSchema.safeParse(body);

  if (!parsed.success) {
    return badRequest("Please enter valid signup details.", validationErrors(parsed.error.issues));
  }

  const identifier = (parsed.data.identifier ?? parsed.data.email ?? "").trim();

  try {
    const user = registerBankOwner({
      fullName: parsed.data.displayName,
      identifier,
      password: parsed.data.password,
    });

    const cookie = createSandboxSession({
      userId: user.id,
      portal: "BANK_ADMIN",
      bankId: null,
      deviceLabel: request.headers.get("user-agent")?.slice(0, 60) || "Web Browser",
    });

    const response = NextResponse.json(
      {
        redirectTo: "/bank-admin/setup",
        displayName: user.displayName,
        portal: "BANK_ADMIN",
        onboardingComplete: false,
      },
      { status: 201 },
    );
    applySessionCookie(response, cookie);
    return response;
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Signup failed.";
    return problem(400, "SIGNUP_FAILED", "Signup failed", msg);
  }
}