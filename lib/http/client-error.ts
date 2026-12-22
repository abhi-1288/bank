export interface ApiProblem {
  type?: string;
  title?: string;
  status?: number;
  code?: string;
  detail?: string;
  traceId?: string;
  errors?: Array<{ field: string; message: string }>;
}

/** Renders the complete API error (message, HTTP status, code, trace id and field
 * errors) so failures are never hidden behind a generic fallback message. */
export function describeApiError(data: unknown, fallback: string): string {
  if (!data || typeof data !== "object") return fallback;
  const problem = data as ApiProblem;
  const lines: string[] = [problem.detail ?? problem.title ?? fallback];

  const meta: string[] = [];
  if (typeof problem.status === "number") meta.push(`HTTP ${problem.status}`);
  if (problem.code) meta.push(problem.code);
  if (problem.traceId) meta.push(`traceId: ${problem.traceId}`);
  if (meta.length) lines.push(meta.join(" · "));

  if (problem.errors?.length) {
    lines.push(problem.errors.map((item) => `${item.field}: ${item.message}`).join("\n"));
  }

  if (typeof (data as { error?: unknown }).error === "string" && lines.length === 1) {
    lines.push((data as { error: string }).error);
  }

  return lines.join("\n");
}
