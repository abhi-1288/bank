export interface ApiProblem {
  type?: string;
  title?: string;
  status?: number;
  code?: string;
  detail?: string;
  traceId?: string;
  errors?: Array<{ field: string; message: string }>;
  error?: string | { code?: string; message?: string; status?: number };
}

/** Renders the complete API error (message, HTTP status, code, trace id and field
 * errors) so failures are never hidden behind a generic fallback message. */
export function describeApiError(data: unknown, fallback: string): string {
  if (!data || typeof data !== "object") return fallback;
  const problem = data as ApiProblem;
  const nestedError = problem.error && typeof problem.error === "object" ? problem.error : undefined;
  const message = problem.detail ?? nestedError?.message ?? problem.title ?? (typeof problem.error === "string" ? problem.error : undefined) ?? fallback;
  const code = problem.code ?? nestedError?.code;
  const status = typeof problem.status === "number" ? problem.status : nestedError?.status;

  const lines: string[] = [message];

  const meta: string[] = [];
  if (typeof status === "number") meta.push(`HTTP ${status}`);
  if (code) meta.push(code);
  if (problem.traceId) meta.push(`traceId: ${problem.traceId}`);
  if (meta.length) lines.push(meta.join(" · "));

  if (problem.errors?.length) {
    lines.push(problem.errors.map((item) => `${item.field}: ${item.message}`).join("\n"));
  }

  return lines.join("\n");
}
