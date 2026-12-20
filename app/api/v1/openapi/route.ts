import { NextResponse } from "next/server";

const spec = {
  openapi: "3.1.0",
  info: {
    title: "BANK APP — Multi-Bank Digital Banking Platform API",
    version: "1.0.0",
    description:
      "Modular monolith REST API specification covering authentication, tenant management, RBAC, maker-checker approvals, double-entry ledger, deposits, loans, cards, cheque books, demand drafts, UPI/FASTag sandbox adapters, and audit logs.",
  },
  servers: [{ url: "/api/v1", description: "Versioned REST API" }],
  paths: {
    "/auth/login": { post: { summary: "Authenticate into one of the 5 portals", tags: ["Auth"] } },
    "/auth/logout": { post: { summary: "Revoke current session and clear cookie", tags: ["Auth"] } },
    "/auth/session": { get: { summary: "Return current authenticated session & permissions", tags: ["Auth"] } },
    "/auth/signup": { post: { summary: "Register a Platform Admin identity (PostgreSQL mode)", tags: ["Auth"] } },
    "/me/sessions": { get: { summary: "List active/revoked sessions for current user", tags: ["Security"] } },
    "/me/sessions/{id}": { delete: { summary: "Revoke a specific session", tags: ["Security"] } },
    "/rbac/permissions": { get: { summary: "Resolve effective RBAC permissions for session", tags: ["RBAC"] } },
    "/platform/tenants": {
      get: { summary: "List provisioned bank tenants", tags: ["Platform"] },
      post: { summary: "Provision a new bank tenant", tags: ["Platform"] },
    },
    "/platform/tenants/{id}": {
      get: { summary: "Read tenant metadata", tags: ["Platform"] },
      patch: { summary: "Update tenant status (ACTIVE/SUSPENDED/ARCHIVED)", tags: ["Platform"] },
    },
    "/platform/health": { get: { summary: "Platform database & tenant count health", tags: ["Platform"] } },
    "/branches": { get: { summary: "List bank branches & IFSC codes", tags: ["Branches"] } },
    "/employees": { get: { summary: "List employees (tenant & branch scoped)", tags: ["Employees"] } },
    "/customers": { get: { summary: "Search customers (tenant & branch scoped)", tags: ["Customers"] } },
    "/sandbox": {
      get: { summary: "Fetch tenant- and role-scoped banking workspace snapshot", tags: ["Core Banking Engine"] },
      post: {
        summary: "Execute RBAC-verified banking operations (double-entry ledger, maker-checker, FD/RD, loans, cards, cheques, DD, UPI/FASTag sandbox)",
        tags: ["Core Banking Engine"],
      },
    },
    "/openapi": { get: { summary: "OpenAPI 3.1 JSON specification", tags: ["Documentation"] } },
  },
};

export async function GET() {
  return NextResponse.json(spec);
}
