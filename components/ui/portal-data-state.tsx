"use client";

import type { ReactNode } from "react";
import { AlertTriangle, Database, Inbox, RefreshCw, ShieldAlert, WifiOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/feedback";
import type { PortalErrorInfo } from "@/components/banking/portal-data-hook";

export function PortalLoadingSkeleton({ cards = 4, rows = 5 }: { cards?: number; rows?: number }) {
  return (
    <div className="space-y-5" aria-busy="true" aria-label="Loading workspace data">
      {cards > 0 ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: cards }).map((_, i) => (
            <Skeleton key={i} className="h-28 rounded-2xl" />
          ))}
        </div>
      ) : null}
      <div className="rounded-2xl border border-line bg-surface p-5">
        <Skeleton className="mb-4 h-5 w-48" />
        <div className="space-y-2.5">
          {Array.from({ length: rows }).map((_, i) => (
            <Skeleton key={i} className="h-10 w-full rounded-lg" />
          ))}
        </div>
      </div>
    </div>
  );
}

export function PortalErrorState({
  error,
  onRetry,
  title,
}: {
  error: PortalErrorInfo;
  onRetry: () => void;
  title?: string;
}) {
  const config = {
    permission: {
      icon: ShieldAlert,
      heading: title ?? "Permission denied",
      border: "border-amber-500/30 bg-amber-500/5",
      iconWrap: "bg-amber-500/15 text-amber-700 dark:text-amber-300",
    },
    network: {
      icon: WifiOff,
      heading: title ?? "Network connection failed",
      border: "border-rose-500/30 bg-rose-500/5",
      iconWrap: "bg-rose-500/15 text-rose-700 dark:text-rose-300",
    },
    unavailable: {
      icon: Database,
      heading: title ?? "PostgreSQL database unavailable",
      border: "border-amber-500/30 bg-amber-500/5",
      iconWrap: "bg-amber-500/15 text-amber-700 dark:text-amber-300",
    },
    error: {
      icon: AlertTriangle,
      heading: title ?? "Unable to load workspace data",
      border: "border-rose-500/30 bg-rose-500/5",
      iconWrap: "bg-rose-500/15 text-rose-700 dark:text-rose-300",
    },
  }[error.kind];

  const Icon = config.icon;

  return (
    <div
      role="alert"
      className={`flex flex-col items-start gap-4 rounded-2xl border p-6 sm:flex-row sm:items-center sm:justify-between ${config.border}`}
    >
      <div className="flex items-start gap-3.5">
        <span className={`grid size-10 shrink-0 place-items-center rounded-xl ${config.iconWrap}`}>
          <Icon className="size-5" />
        </span>
        <div className="min-w-0 space-y-1">
          <h3 className="text-sm font-semibold text-ink">{config.heading}</h3>
          <pre className="whitespace-pre-wrap font-sans text-xs leading-relaxed text-muted">{error.message}</pre>
          {error.status || error.code ? (
            <p className="font-mono text-[11px] text-muted">
              {[error.status ? `HTTP ${error.status}` : null, error.code].filter(Boolean).join(" · ")}
            </p>
          ) : null}
        </div>
      </div>
      <Button size="sm" variant="secondary" onClick={onRetry} className="shrink-0">
        <RefreshCw className="size-3.5" /> Retry
      </Button>
    </div>
  );
}

export function PortalEmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-line bg-surface2/40 px-6 py-10 text-center">
      <span className="mb-3 grid size-10 place-items-center rounded-xl bg-surface text-muted shadow-xs">
        <Inbox className="size-5" />
      </span>
      <p className="text-sm font-semibold text-ink">{title}</p>
      <p className="mt-1 max-w-md text-xs text-muted">{description}</p>
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}
