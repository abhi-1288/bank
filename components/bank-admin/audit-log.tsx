import { Database } from "lucide-react";
import { Card, CardHeader } from "@/components/ui/card";
import { DataTable, type Column } from "@/components/ui/data-table";
import { StatusBadge } from "@/components/ui/badge";
import { formatDateTime } from "@/lib/format";

interface AuditEvent {
  id: string;
  actorName: string | null;
  action: string;
  entityType: string | null;
  entityId: string | null;
  payload: Record<string, unknown>;
  createdAt: string;
}

export function AuditLog({ events }: { events: AuditEvent[] }) {
  const columns: Column<AuditEvent>[] = [
    { key: "when", header: "Timestamp", render: (e) => <span className="text-xs">{formatDateTime(e.createdAt)}</span> },
    { key: "actor", header: "Actor", render: (e) => e.actorName ?? "System" },
    { key: "action", header: "Action", render: (e) => <span className="font-mono text-xs font-semibold text-ink">{e.action}</span> },
    { key: "entity", header: "Entity", render: (e) => `${e.entityType ?? "—"} · ${e.entityId ?? "—"}` },
    {
      key: "details",
      header: "Details",
      render: (e) => {
        const details = Object.entries(e.payload)
          .filter(([key]) => key !== "actorName")
          .map(([key, value]) => `${key}=${typeof value === "object" ? JSON.stringify(value) : String(value)}`)
          .join(" · ");
        return <span className="text-xs text-muted">{details || "—"}</span>;
      },
    },
    { key: "type", header: "Status", render: () => <StatusBadge status="LIVE" /> },
  ];

  return (
    <Card>
      <CardHeader
        title="Tenant audit log"
        subtitle={`Latest ${events.length} events from banking.audit_events (append-only)`}
        action={<span className="flex items-center gap-1.5 text-[11px] font-semibold text-muted"><Database className="size-3.5" /> POSTGRESQL</span>}
      />
      <DataTable columns={columns} rows={events} empty="No audit events recorded for this bank yet." />
    </Card>
  );
}
