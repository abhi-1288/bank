import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { POST as signup } from "@/app/api/v1/auth/signup/route";
import { POST as setup } from "@/app/api/v1/bank-owner/setup/route";
import { GET as sandboxRead, POST as sandboxWrite } from "@/app/api/v1/sandbox/route";

describe("persistent auth routes", () => {
  it("fails closed for the legacy aggregate sandbox read and write endpoints", async () => {
    for (const response of [await sandboxRead(), await sandboxWrite()]) {
      expect(response.status).toBe(503);
      expect(await response.json()).toMatchObject({
        error: { code: "WORKFLOW_NOT_PERSISTED" },
      });
    }
  });

  it("rejects invalid signup payloads with a structured validation problem", async () => {
    const request = new Request("http://localhost:3000/api/v1/auth/signup", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });
    // @ts-expect-error - NextRequest extends Request
    const response = await signup(request);
    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ code: "INVALID_REQUEST" });
  });

  it("requires authentication for the bank setup endpoint", async () => {
    const request = new Request("http://localhost:3000/api/v1/bank-owner/setup", {
      method: "POST",
    });
    Object.defineProperty(request, "cookies", { value: { get: () => undefined } });
    // @ts-expect-error - NextRequest adds cookies
    const response = await setup(request);
    expect(response.status).toBe(401);
    expect(await response.json()).toMatchObject({ code: "UNAUTHENTICATED" });
  });
});
