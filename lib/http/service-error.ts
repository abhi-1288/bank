import { problem, type Problem, badRequest, validationErrors } from "@/lib/http/problem";
import { BranchServiceError } from "@/lib/bank-admin/branches";
import { EmployeeServiceError } from "@/lib/bank-admin/employees";
import { IdentityCreateError } from "@/lib/identity/create";
import { IdentityManageError } from "@/lib/identity/manage";

type ServiceError = BranchServiceError | EmployeeServiceError | IdentityCreateError | IdentityManageError;

function isServiceError(error: unknown): error is ServiceError {
  return (
    error instanceof BranchServiceError ||
    error instanceof EmployeeServiceError ||
    error instanceof IdentityCreateError ||
    error instanceof IdentityManageError
  );
}

/** Maps domain and PostgreSQL errors to the same RFC-7807 Problem shape used elsewhere. */
export function serviceErrorResponse(error: unknown, fallbackTitle = "Operation failed"): ReturnType<typeof problem> {
  if (isServiceError(error)) {
    return problem(error.status, error.code, fallbackTitle, error.message);
  }
  const pgError = error as { code?: string; constraint?: string; detail?: string };
  if (pgError?.code === "23505") {
    return problem(409, "DUPLICATE_RECORD", fallbackTitle, pgError.detail ?? "A record with these values already exists.");
  }
  if (pgError?.code === "23503") {
    return problem(400, "INVALID_REFERENCE", fallbackTitle, pgError.detail ?? "A referenced record does not exist.");
  }
  console.error(`[bank-admin] ${fallbackTitle}:`, error);
  return problem(500, "INTERNAL_ERROR", fallbackTitle, "An unexpected error occurred while persisting the operation.");
}

export type ProblemResponse = ReturnType<typeof problem>;
export { badRequest, validationErrors };
export type { Problem };
