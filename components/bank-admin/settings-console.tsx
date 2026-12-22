import Link from "next/link";
import { Clock3, Database } from "lucide-react";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/badge";
import { formatDateTime } from "@/lib/format";

interface NumberingConfig {
  version: number;
  branch_prefix_digits: number;
  product_code_digits: number;
  internal_prefix: string;
  sequence_digits: number;
  updated_by: string;
  updatedAt: string;
}

export function BankSettingsConsole({ numbering }: { numbering: NumberingConfig | null }) {
  return (
    <div className="space-y-5">
      <div className="flex items-start gap-3 rounded-xl border border-warning/25 bg-warning/10 px-4 py-3">
        <Clock3 className="mt-0.5 size-4 shrink-0 text-warning" />
        <p className="text-sm text-ink">
          <strong>Phase C — numbering format and maker-checker workflow rule editing not yet implemented.</strong> The active account-numbering
          configuration below is read from PostgreSQL (<code className="mx-1 font-mono text-xs">public.account_number_configs</code>);
          no save or toggle controls are shown.
        </p>
      </div>

      <Card>
        <CardHeader
          title="Active account-number generation format"
          subtitle="Stored during bank setup; versioned editing is scheduled for Phase C"
          action={<span className="flex items-center gap-1.5 text-[11px] font-semibold text-muted"><Database className="size-3.5" /> POSTGRESQL</span>}
        />
        {numbering ? (
          <CardBody className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <ConfigItem label="Format version" value={`v${numbering.version}`} />
            <ConfigItem label="Branch prefix digits" value={numbering.branch_prefix_digits} />
            <ConfigItem label="Product code digits" value={numbering.product_code_digits} />
            <ConfigItem label="Internal prefix" value={numbering.internal_prefix} />
            <ConfigItem label="Sequence digits" value={numbering.sequence_digits} />
            <ConfigItem label="Last updated by" value={numbering.updated_by} />
            <ConfigItem label="Last updated at" value={formatDateTime(numbering.updatedAt)} />
            <ConfigItem label="Implementation status" value={<StatusBadge status="NOT_IMPLEMENTED" />} />
          </CardBody>
        ) : (
          <CardBody>
            <p className="text-sm text-muted">No account numbering configuration has been persisted for this bank yet.</p>
          </CardBody>
        )}
      </Card>
      <Link href="/bank-admin" className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand hover:underline">
        Return to Bank Admin overview
      </Link>
    </div>
  );
}

function ConfigItem({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-line bg-surface2/40 px-4 py-3">
      <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">{label}</p>
      <div className="mt-1 text-base font-semibold text-ink">{value}</div>
    </div>
  );
}
