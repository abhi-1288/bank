"use client";

import { useCallback, useEffect, useState } from "react";
import { useApp } from "@/components/providers/app-providers";
import { describeApiError } from "@/lib/http/client-error";

export interface PortalErrorInfo {
  message: string;
  status: number | null;
  code: string | null;
  kind: "permission" | "network" | "unavailable" | "error";
}

function classifyError(status: number | null, code: string | null): PortalErrorInfo["kind"] {
  if (status === 401 || status === 403) return "permission";
  if (status === 503 || code === "DATABASE_UNAVAILABLE") return "unavailable";
  if (status === null) return "network";
  return "error";
}

function extractErrorMeta(body: unknown, fallbackStatus: number): { message: string; code: string | null } {
  const obj = body && typeof body === "object" ? (body as Record<string, unknown>) : {};
  const nested = obj.error && typeof obj.error === "object" ? (obj.error as Record<string, unknown>) : undefined;
  const code =
    typeof obj.code === "string"
      ? obj.code
      : typeof nested?.code === "string"
        ? nested.code
        : null;
  const message = describeApiError(body, `Request failed with HTTP ${fallbackStatus}.`);
  return { message, code };
}

export function usePortalData<T = Record<string, unknown>>(endpoint: string) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<PortalErrorInfo | null>(null);
  const { notify } = useApp();

  const fetchData = useCallback(
    async (isManualRefresh: boolean) => {
      if (isManualRefresh) setRefreshing(true);
      try {
        const res = await fetch(endpoint, { cache: "no-store" });
        const json = await res.json().catch(() => null);
        if (!res.ok) {
          const { message, code } = extractErrorMeta(json, res.status);
          setData(null);
          setError({
            message,
            status: res.status,
            code,
            kind: classifyError(res.status, code),
          });
          return;
        }
        setData(json as T);
        setError(null);
      } catch {
        setData(null);
        setError({
          message: "Unable to reach the banking API. Check your network connection and retry.",
          status: null,
          code: "NETWORK_ERROR",
          kind: "network",
        });
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [endpoint],
  );

  useEffect(() => {
    let active = true;
    fetch(endpoint, { cache: "no-store" })
      .then(async (res) => {
        const json = await res.json().catch(() => null);
        if (!active) return;
        if (!res.ok) {
          const { message, code } = extractErrorMeta(json, res.status);
          setData(null);
          setError({
            message,
            status: res.status,
            code,
            kind: classifyError(res.status, code),
          });
          return;
        }
        setData(json as T);
        setError(null);
      })
      .catch(() => {
        if (!active) return;
        setData(null);
        setError({
          message: "Unable to reach the banking API. Check your network connection and retry.",
          status: null,
          code: "NETWORK_ERROR",
          kind: "network",
        });
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [endpoint]);

  const refresh = useCallback(async () => {
    await fetchData(true);
  }, [fetchData]);

  const mutate = useCallback(
    async <R = Record<string, unknown>>(
      targetUrl: string,
      options: { method?: "POST" | "PATCH" | "PUT" | "DELETE"; body?: Record<string, unknown> },
      successTitle?: string,
      successDetail?: string,
    ) => {
      try {
        const res = await fetch(targetUrl, {
          method: options.method ?? "POST",
          headers: { "Content-Type": "application/json" },
          body: options.body ? JSON.stringify(options.body) : undefined,
        });
        const json = await res.json().catch(() => null);
        if (!res.ok) {
          const { message, code } = extractErrorMeta(json, res.status);
          notify("error", res.status === 403 ? "Permission denied" : "Action failed", message);
          return {
            ok: false as const,
            error: message,
            code,
            status: res.status,
            data: json as R | null,
          };
        }
        if (successTitle) notify("success", successTitle, successDetail);
        await fetchData(true);
        return { ok: true as const, data: json as R };
      } catch {
        const message = "Network error while sending request. No changes were confirmed.";
        notify("error", "Network error", message);
        return { ok: false as const, error: message, code: "NETWORK_ERROR", status: null, data: null };
      }
    },
    [fetchData, notify],
  );

  return { data, loading, refreshing, error, refresh, mutate };
}

export function downloadCsv(filename: string, headers: string[], rows: Array<Array<string | number>>) {
  const esc = (v: string | number) => {
    const s = String(v ?? "");
    return /[",\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
  };
  const csv = [headers.map(esc).join(","), ...rows.map((r) => r.map(esc).join(","))].join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
