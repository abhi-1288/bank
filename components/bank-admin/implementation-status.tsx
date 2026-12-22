import Link from "next/link";
import { ArrowLeft, Clock3, Database } from "lucide-react";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/badge";

export function ImplementationStatus({
  title,
  phase,
  description,
  capabilities,
  metrics = [],
}: {
  title: string;
  phase: string;
  description: string;
  capabilities: string[];
  metrics?: Array<{ label: string; value: string | number }>;
}) {
  return (
    <div className="space-y-5">
      <Card>
        <CardHeader
          title={title}
          subtitle={`${phase} · implementation status`}
          action={<StatusBadge status="NOT_IMPLEMENTED" />}
        />
        <CardBody className="space-y-4">
          <div className="flex items-start gap-3 rounded-xl border border-warning/25 bg-warning/10 px-4 py-3">
            <Clock3 className="mt-0.5 size-4 shrink-0 text-warning" />
            <p className="text-sm text-ink">{description}</p>
          </div>
          {metrics.length > 0 ? (
            <div className="rounded-xl border border-line bg-surface2/50 p-4">
              <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted">
                <Database className="size-3.5" /> Current PostgreSQL state (read-only)
              </p>
              <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {metrics.map((m) => (
                  <div key={m.label} className="rounded-lg border border-line bg-surface px-3 py-2">
                    <p className="text-[11px] text-muted">{m.label}</p>
                    <p className="mt-1 text-lg font-bold text-ink">{m.value}</p>
                  </div>
                ))}
              </div>
            </div>
          ) : null}
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-muted">Scheduled capabilities (not yet enabled)</p>
            <ul className="mt-2 grid gap-2 sm:grid-cols-2">
              {capabilities.map((item) => (
                <li key={item} className="rounded-lg border border-line px-3 py-2 text-xs text-muted">{item}</li>
              ))}
            </ul>
          </div>
          <Link href="/bank-admin" className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand hover:underline">
            <ArrowLeft className="size-3.5" /> Return to Bank Admin overview
          </Link>
        </CardBody>
      </Card>
    </div>
  );
}
