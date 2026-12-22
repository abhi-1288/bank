import { describe, expect, it } from "vitest";
import { describeApiError } from "@/lib/http/client-error";

describe("API error rendering", () => {
  it("shows the full problem details including status, code and trace id", () => {
    const message = describeApiError(
      {
        title: "Signup failed",
        status: 409,
        code: "EMAIL_EXISTS",
        detail: "An account with this email already exists.",
        traceId: "abc123",
        errors: [{ field: "identifier", message: "already in use" }],
      },
      "Generic fallback",
    );
    expect(message).toContain("An account with this email already exists.");
    expect(message).not.toContain("Generic fallback");
    expect(message).toContain("HTTP 409");
    expect(message).toContain("EMAIL_EXISTS");
    expect(message).toContain("traceId: abc123");
    expect(message).toContain("identifier: already in use");
  });

  it("falls back to a descriptive message when no body is returned", () => {
    expect(describeApiError(null, "Sign up failed (HTTP 500).")).toBe("Sign up failed (HTTP 500).");
  });
});
