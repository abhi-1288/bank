"use client";

import { useCallback, useEffect, useState } from "react";
import { useApp } from "@/components/providers/app-providers";

export function useSandboxData<T = Record<string, unknown>>() {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { notify } = useApp();

  const refresh = useCallback(async () => {
    try {
      const res = await fetch("/api/v1/sandbox", { cache: "no-store" });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        setError(err.detail ?? "Unable to load banking data.");
        return;
      }
      const json = (await res.json()) as T;
      setData(json);
      setError(null);
    } catch {
      setError("Network error while loading workspace.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/v1/sandbox", { cache: "no-store" })
      .then(async (res) => {
        if (cancelled) return;
        if (!res.ok) {
          const err = await res.json().catch(() => ({}));
          setError(err.detail ?? "Unable to load banking data.");
          return;
        }
        const json = (await res.json()) as T;
        if (!cancelled) {
          setData(json);
          setError(null);
        }
      })
      .catch(() => {
        if (!cancelled) setError("Network error while loading workspace.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const mutate = useCallback(
    async (action: string, payload: Record<string, unknown> = {}, successTitle?: string) => {
      try {
        const res = await fetch("/api/v1/sandbox", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action, payload }),
        });
        const json = await res.json().catch(() => ({}));
        if (!res.ok) {
          notify("error", json.title ?? "Action failed", json.detail ?? "Request could not be completed.");
          return { ok: false as const, error: json.detail ?? "Failed", data: json };
        }
        if (successTitle) notify("success", successTitle);
        await refresh();
        return { ok: true as const, data: json };
      } catch {
        notify("error", "Network error", "Unable to reach the banking API.");
        return { ok: false as const, error: "Network error", data: null };
      }
    },
    [notify, refresh],
  );

  return { data, loading, error, refresh, mutate };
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
