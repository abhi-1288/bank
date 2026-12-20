import { NextResponse } from "next/server";
import { newId } from "@/lib/utils";

export interface Problem {
  type: string;
  title: string;
  status: number;
  code: string;
  detail?: string;
  traceId: string;
  errors?: Array<{ field: string; message: string }>;
}

const BASE = "https://api.bankapp.example/errors";

export function problem(
  status: number,
  code: string,
  title: string,
  detail?: string,
  errors?: Array<{ field: string; message: string }>,
): NextResponse {
  const body: Problem = {
    type: `${BASE}/${code.toLowerCase()}`,
    title,
    status,
    code,
    traceId: newId(),
    ...(detail ? { detail } : {}),
    ...(errors?.length ? { errors } : {}),
  };
  return NextResponse.json(body, { status, headers: { "X-Request-Id": body.traceId } });
}

export const unauthorized = (detail = "Authentication is required.") =>
  problem(401, "UNAUTHENTICATED", "Unauthenticated", detail);

export const forbidden = (detail = "You do not have permission to perform this action.") =>
  problem(403, "FORBIDDEN", "Forbidden", detail);

export const badRequest = (detail = "The request is invalid.", errors?: Array<{ field: string; message: string }>) =>
  problem(400, "INVALID_REQUEST", "Invalid request", detail, errors);

export const notFound = (detail = "The requested resource was not found.") =>
  problem(404, "NOT_FOUND", "Not found", detail);

export const conflict = (detail: string) => problem(409, "CONFLICT", "Conflict", detail);

export const tooMany = (detail = "Too many attempts. Please try again later.") =>
  problem(429, "RATE_LIMITED", "Too many requests", detail);

export function validationErrors(issues: Array<{ path: PropertyKey[]; message: string }>) {
  return issues.map((issue) => ({ field: issue.path.join(".") || "body", message: issue.message }));
}
