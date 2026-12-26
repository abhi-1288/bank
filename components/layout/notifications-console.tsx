"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { CheckCheck, ChevronRight } from "lucide-react";
import MuiButton from "@mui/material/Button";
import { useLiveNotifications } from "@/components/layout/live-notifications";
import { PortalEmptyState } from "@/components/ui/portal-data-state";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { formatDateTime } from "@/lib/format";
import type { LiveNotificationCategory } from "@/lib/notifications/types";

type Filter = "ALL" | "UNREAD" | LiveNotificationCategory;

const SEVERITY_STYLES = {
  danger: "border-rose-500/30 bg-rose-500/5",
  warning: "border-amber-500/30 bg-amber-500/5",
  info: "border-line bg-surface2/30",
  success: "border-emerald-500/30 bg-emerald-500/5",
} as const;

export function NotificationsConsole() {
  const { notifications, unreadCount, counts, connected, lastUpdatedAt, markAllRead, markRead } =
    useLiveNotifications();
  const [filter, setFilter] = useState<Filter>("ALL");

  const filtered = useMemo(() => {
    if (filter === "ALL") return notifications;
    if (filter === "UNREAD") return notifications.filter((n) => !n.read);
    return notifications.filter((n) => n.category === filter);
  }, [notifications, filter]);

  return (
    <div className="space-y-5">
      <Card>
        <CardHeader
          title="Live notifications"
          subtitle={connected ? "Connected via server-sent events · updates automatically" : "Reconnecting to live feed…"}
          action={
            <div className="flex items-center gap-2">
              <span
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold",
                  connected
                    ? "border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                    : "border-amber-500/25 bg-amber-500/10 text-amber-700 dark:text-amber-300",
                )}
              >
                <span className={cn("size-1.5 rounded-full", connected ? "bg-emerald-500" : "bg-amber-500")} />
                {connected ? "Live" : "Offline"}
              </span>
              <MuiButton
                size="small"
                variant="outlined"
                disabled={unreadCount === 0}
                startIcon={<CheckCheck className="size-3.5" />}
                onClick={markAllRead}
              >
                Mark all read
              </MuiButton>
            </div>
          }
        />
        <CardBody className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Stat label="Unread notifications" value={counts.notifications} />
            <Stat label="Pending approvals" value={counts.approvals} />
            <Stat label="KYC pending" value={counts.kyc} />
            <Stat label="Open service requests" value={counts.serviceRequests} />
          </div>

          <div className="flex flex-wrap gap-1.5 border-b border-line pb-3">
            {(
              [
                ["ALL", "All"],
                ["UNREAD", `Unread (${unreadCount})`],
                ["APPROVAL", "Approvals"],
                ["KYC", "KYC"],
                ["SERVICE_REQUEST", "Service requests"],
                ["SYSTEM", "System"],
              ] as Array<[Filter, string]>
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setFilter(key)}
                className={cn(
                  "rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors",
                  filter === key ? "bg-[#102A43] text-white dark:bg-[#2563eb]" : "text-muted hover:bg-surface2 hover:text-ink",
                )}
              >
                {label}
              </button>
            ))}
          </div>

          {filtered.length === 0 ? (
            <PortalEmptyState
              title="Nothing to show"
              description="No notifications match this filter. The feed refreshes automatically as new items arrive."
            />
          ) : (
            <ul className="space-y-2.5">
              {filtered.map((n) => (
                <li
                  key={n.id}
                  className={cn(
                    "flex flex-wrap items-start justify-between gap-3 rounded-xl border px-4 py-3",
                    SEVERITY_STYLES[n.severity],
                    !n.read && "ring-1 ring-brand/20",
                  )}
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      {!n.read ? <span className="size-2 rounded-full bg-brand" aria-label="Unread" /> : null}
                      <span className="text-[10px] font-bold uppercase tracking-wider text-muted">{n.category.replaceAll("_", " ")}</span>
                      <span className="text-[11px] text-muted">· {formatDateTime(n.createdAt)}</span>
                    </div>
                    <p className="text-sm font-semibold text-ink">{n.title}</p>
                    <p className="text-xs text-muted">{n.body}</p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {!n.read ? (
                      <MuiButton size="small" color="inherit" onClick={() => markRead(n.id)}>
                        Mark read
                      </MuiButton>
                    ) : null}
                    <Link
                      href={n.href}
                      onClick={() => markRead(n.id)}
                      className="inline-flex h-8 items-center gap-1 rounded-lg border border-line bg-surface px-2.5 text-[11px] font-semibold text-ink hover:bg-surface2"
                    >
                      Open <ChevronRight className="size-3.5" />
                    </Link>
                  </div>
                </li>
              ))}
            </ul>
          )}

          {lastUpdatedAt ? (
            <p className="text-[11px] text-muted">Last server sync: {formatDateTime(lastUpdatedAt)}</p>
          ) : null}
        </CardBody>
      </Card>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-2xl border border-line bg-surface px-4 py-3">
      <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">{label}</p>
      <p className="mt-1 text-xl font-bold text-ink">{value}</p>
    </div>
  );
}
