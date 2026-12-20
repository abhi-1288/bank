"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Copy, Download } from "lucide-react";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useApp } from "@/components/providers/app-providers";

interface OpenApiSpec {
  openapi: string;
  info: { title: string; version: string; description?: string };
  paths: Record<string, Record<string, { summary?: string; tags?: string[]; description?: string }>>;
}

const METHOD_COLORS: Record<string, string> = {
  get: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
  post: "bg-sky-500/10 text-sky-700 dark:text-sky-300",
  put: "bg-amber-500/10 text-amber-700 dark:text-amber-300",
  patch: "bg-amber-500/10 text-amber-700 dark:text-amber-300",
  delete: "bg-rose-500/10 text-rose-700 dark:text-rose-300",
};

export function ApiDocsViewer() {
  const [spec, setSpec] = useState<OpenApiSpec | null>(null);
  const { notify } = useApp();

  useEffect(() => {
    void fetch("/api/v1/openapi")
      .then((r) => r.json())
      .then((d: OpenApiSpec) => setSpec(d))
      .catch(() => notify("error", "Unable to load OpenAPI spec"));
  }, [notify]);

  function handleDownload() {
    if (!spec) return;
    const blob = new Blob([JSON.stringify(spec, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "openapi-3.1.json";
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleCopy() {
    if (!spec) return;
    await navigator.clipboard.writeText(JSON.stringify(spec, null, 2));
    notify("success", "OpenAPI JSON copied to clipboard");
  }

  const grouped = new Map<string, Array<{ path: string; method: string; summary: string; description: string }>>();
  if (spec) {
    for (const [path, ops] of Object.entries(spec.paths ?? {})) {
      for (const [method, meta] of Object.entries(ops)) {
        const tag = meta.tags?.[0] ?? "General";
        const list = grouped.get(tag) ?? [];
        list.push({
          path,
          method,
          summary: meta.summary ?? "",
          description: meta.description ?? "",
        });
        grouped.set(tag, list);
      }
    }
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-5 py-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link href="/login" className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand hover:underline">
            <ArrowLeft className="size-3.5" /> Back to Sign In
          </Link>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-ink">
            {spec?.info.title ?? "Banking Platform API Reference"}
          </h1>
          <p className="mt-1 text-sm text-muted">
            {spec ? `OpenAPI ${spec.openapi} · Version ${spec.info.version}` : "Loading contract…"}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button size="sm" variant="secondary" onClick={handleCopy} disabled={!spec}>
            <Copy className="size-4" /> Copy JSON
          </Button>
          <Button size="sm" onClick={handleDownload} disabled={!spec}>
            <Download className="size-4" /> Download Spec
          </Button>
        </div>
      </div>

      {spec?.info.description ? (
        <Card>
          <CardBody className="text-sm text-muted">{spec.info.description}</CardBody>
        </Card>
      ) : null}

      {[...grouped.entries()].map(([tag, endpoints]) => (
        <Card key={tag}>
          <CardHeader title={tag} subtitle={`${endpoints.length} endpoint(s)`} />
          <div className="divide-y divide-line">
            {endpoints.map((ep) => (
              <div key={`${ep.method}-${ep.path}`} className="flex flex-col gap-1.5 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex flex-wrap items-center gap-3">
                  <span
                    className={`inline-flex w-16 justify-center rounded-md px-2 py-0.5 font-mono text-[11px] font-bold uppercase ${
                      METHOD_COLORS[ep.method.toLowerCase()] ?? "bg-surface2 text-ink"
                    }`}
                  >
                    {ep.method}
                  </span>
                  <code className="font-mono text-xs font-semibold text-ink">{ep.path}</code>
                </div>
                <p className="text-xs text-muted">{ep.summary || ep.description}</p>
              </div>
            ))}
          </div>
        </Card>
      ))}
    </div>
  );
}
