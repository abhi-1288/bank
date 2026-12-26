"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Database, ChevronLeft, ChevronRight } from "lucide-react";
import { Card, CardHeader } from "@/components/ui/card";
import { DataTable, type Column } from "@/components/ui/data-table";
import { StatusBadge } from "@/components/ui/badge";
import { formatDateTime } from "@/lib/format";

export interface AuditEvent {
  id: string;
  actorName: string | null;
  action: string;
  entityType: string | null;
  entityId: string | null;
  payload: Record<string, unknown>;
  createdAt: string;
}

export interface AuditLogInitialData {
  items: AuditEvent[];
  total: number;
  page: number;
  pageSize: number;
  range: "today" | "7d" | "older";
  branchMap: Record<string, { name: string; code: string }>;
  purgedOlderThan7Days?: number;
}

type Range = "today" | "7d" | "older";

function resolveBranchName(
  _entityType: string | null,
  entityId: string | null,
  payload: Record<string, unknown>,
  branchMap: Record<string, { name: string; code: string }>,
): string | null {
  const candidates: string[] = [];
  if (entityId) candidates.push(entityId);
  for (const [key, value] of Object.entries(payload ?? {})) {
    if (/branch/i.test(key) && typeof value === "string") candidates.push(value);
  }
  for (const id of candidates) {
    const b = branchMap[id];
    if (b) return `${b.name} (${b.code})`;
  }
  return null;
}

function formatDetails(payload: Record<string, unknown>, branchMap: Record<string, { name: string; code: string }>) {
  return Object.entries(payload ?? {})
    .filter(([key]) => key !== "actorName")
    .map(([key, value]) => {
      if (/branch/i.test(key) && typeof value === "string") {
        const b = branchMap[value];
        return b ? `${key}=${b.name} (${b.code})` : `${key}=${value}`;
      }
      return `${key}=${typeof value === "object" ? JSON.stringify(value) : String(value)}`;
    })
    .join(" · ");
}

export function AuditLog({ initial }: { initial: AuditLogInitialData }) {
  const [range, setRange] = useState<Range>(initial.range ?? "today");
  const [page, setPage] = useState(initial.page ?? 1);
  const [data, setData] = useState<AuditLogInitialData>(initial);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const pageSize = 15;
  const totalPages = Math.max(1, Math.ceil((data.total ?? 0) / pageSize));

  const didMount = useRef(false);
  useEffect(() => {
    // Skip the very first mount (we already have server-provided initial data),
    // but still allow subsequent fetches when filters change.
    if (!didMount.current) {
      didMount.current = true;
      // Still purge-on-load once to honor retention even on first render.
      void fetch(`/api/v1/bank-admin/audit?range=${encodeURIComponent(range)}&page=${page}&pageSize=${pageSize}`, { cache: "no-store" })
        .then(async (res) => {
          const json = await res.json();
          if (res.ok) setData(json as AuditLogInitialData);
        })
        .catch(() => {});
      return;
    }
    let cancelled = false;
    async function load() {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch(
          `/api/v1/bank-admin/audit?range=${encodeURIComponent(range)}&page=${page}&pageSize=${pageSize}`,
          { cache: "no-store" },
        );
        const json = await res.json();
        if (!res.ok) throw new Error(json?.detail || json?.error || "Failed to load audit log");
        if (!cancelled) setData(json as AuditLogInitialData);
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : "Failed to load audit log");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [range, page]);

  // When range changes, reset to page 1
  function onRangeChange(next: Range) {
    setRange(next);
    setPage(1);
  }

  const columns: Column<AuditEvent>[] = useMemo(
    () => [
      { key: "when", header: "Timestamp", render: (e) => <span className="text-xs whitespace-nowrap">{formatDateTime(e.createdAt)}</span> },
      { key: "actor", header: "Actor", render: (e) => <span className="text-xs">{e.actorName ?? "System"}</span> },
      { key: "action", header: "Action", render: (e) => <span className="font-mono text-xs font-semibold text-ink">{e.action}</span> },
      {
        key: "entity",
        header: "Entity",
        render: (e) => {
          const branchName = resolveBranchName(e.entityType, e.entityId, e.payload, data.branchMap || {});
          const entityLabel = e.entityType ?? "—";
          const idLabel = e.entityId ?? "—";
          return (
            <div className="text-xs">
              <div>{entityLabel} · {idLabel}</div>
              {branchName ? <div className="text-muted">Branch: {branchName}</div> : null}
            </div>
          );
        },
      },
      {
        key: "details",
        header: "Details",
        render: (e) => {
          const details = formatDetails(e.payload || {}, data.branchMap || {});
          return <span className="text-xs text-muted break-words whitespace-normal">{details || "—"}</span>;
        },
      },
      { key: "type", header: "Status", render: () => <StatusBadge status="LIVE" /> },
    ],
    [data.branchMap],
  );

  const rangeLabel: Record<Range, string> = {
    today: "Today (default)",
    "7d": "Previous 7 days (rolling)",
    older: "Older than 7 days (purged)",
  };

  return (
    <Card>
      <CardHeader
        title="Tenant audit log"
        subtitle={`Append-only audit events from banking.audit_events. Showing ${data.items.length} of ${data.total} events.`}
        action={
          <span className="flex items-center gap-1.5 text-[11px] font-semibold text-muted">
            <Database className="size-3.5" /> POSTGRESQL
          </span>
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 border-b border-line">
        <div className="flex items-center gap-2">
          <label className="text-xs font-medium text-muted">Filter</label>
          <select
            className="h-9 rounded-md border border-line bg-white px-3 text-sm text-ink"
            value={range}
            onChange={(e) => onRangeChange(e.target.value as Range)}
            disabled={loading}
          >
            <option value="today">{rangeLabel.today}</option>
            <option value="7d">{rangeLabel["7d"]}</option>
            <option value="older">{rangeLabel.older}</option>
          </select>
          {range === "older" ? (
            <span className="text-[11px] text-amber-700 bg-amber-50 border border-amber-200 rounded px-2 py-1">
              Events older than 7 days are automatically deleted from the database.
            </span>
          ) : null}
        </div>

        <div className="flex items-center gap-2 text-xs text-muted">
          {loading ? <span>Loading…</span> : null}
          {typeof data.purgedOlderThan7Days === "number" && data.purgedOlderThan7Days > 0 ? (
            <span className="text-rose-700">Purged {data.purgedOlderThan7Days} old events</span>
          ) : null}
          <span>
            Page {data.page || page} / {totalPages}
          </span>
          <button
            type="button"
            className="inline-flex items-center gap-1 rounded-md border border-line px-2.5 py-1.5 text-xs font-medium text-ink disabled:opacity-40"
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={loading || page <= 1}
          >
            <ChevronLeft className="size-3.5" /> Prev
          </button>
          <button
            type="button"
            className="inline-flex items-center gap-1 rounded-md border border-line px-2.5 py-1.5 text-xs font-medium text-ink disabled:opacity-40"
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            disabled={loading || page >= totalPages}
          >
            Next <ChevronRight className="size-3.5" />
          </button>
        </div>
      </div>

      {error ? (
        <div className="px-5 py-4 text-sm text-rose-700 bg-rose-50 border-b border-rose-100">{error}</div>
      ) : null}

      <DataTable
        columns={columns}
        rows={data.items || []}
        empty={range === "older" ? "No events older than 7 days (older events are purged automatically)." : "No audit events found for this filter."}
      />

      <div className="flex items-center justify-between gap-3 px-5 py-3 border-t border-line text-xs text-muted">
        <span>15 lines per page · Default filter: Today · Retention: last 7 days kept</span>
        <span>{data.total} total</span>
      </div>
    </Card>
  );
}
