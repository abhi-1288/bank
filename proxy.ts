import { NextResponse, type NextRequest } from "next/server";

/**
 * Next.js 16 "Proxy" (formerly middleware). OPTIMISTIC CHECK ONLY:
 * it redirects requests without a session cookie. Real session validation,
 * tenant resolution and permission checks happen in Server Components and
 * Route Handlers (lib/auth/session.ts, lib/auth/access.ts).
 */
export function proxy(request: NextRequest) {
  const cookieName = process.env.SESSION_COOKIE_NAME ?? "bankapp_session";
  if (request.cookies.get(cookieName)?.value) return NextResponse.next();

  if (request.nextUrl.pathname.startsWith("/api/")) {
    return NextResponse.json(
      {
        type: "https://api.bankapp.example/errors/unauthenticated",
        title: "Unauthenticated",
        status: 401,
        code: "UNAUTHENTICATED",
        detail: "Authentication is required.",
        traceId: crypto.randomUUID(),
      },
      { status: 401 },
    );
  }
  return NextResponse.redirect(new URL("/login", request.url));
}

export const config = {
  matcher: [
    "/platform/:path*",
    "/bank-admin/:path*",
    "/head-office/:path*",
    "/branch/:path*",
    "/customer/:path*",
    "/api/v1/((?!auth/login|auth/signup|auth/banks/|openapi).*)",
  ],
};
