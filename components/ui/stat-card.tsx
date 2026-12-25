import type { ReactNode } from "react";
import { Card } from "@/components/ui/card";

export function StatCard({
  label,
  value,
  hint,
  icon,
  tone = "brand",
}: {
  label: string;
  value: ReactNode;
  hint?: string;
  icon?: ReactNode;
  tone?: "brand" | "success" | "warning" | "danger";
}) {
  const toneStyles = {
    brand: "bg-brand/8 text-brand dark:bg-blue-500/12 dark:text-blue-300",
    success: "bg-emerald-500/8 text-emerald-700 dark:bg-emerald-500/12 dark:text-emerald-300",
    warning: "bg-amber-500/8 text-amber-700 dark:bg-amber-500/12 dark:text-amber-300",
    danger: "bg-rose-500/8 text-rose-700 dark:bg-rose-500/12 dark:text-rose-300",
  }[tone];

  return (
    <Card className="p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium text-muted">{label}</p>
          <p className="tabular mt-2 truncate text-[26px] font-semibold leading-tight tracking-tight text-ink">
            {value}
          </p>
          {hint ? <p className="mt-1.5 text-xs text-muted">{hint}</p> : null}
        </div>
        {icon ? (
          <span className={`grid size-10 shrink-0 place-items-center rounded-xl ${toneStyles}`}>
            {icon}
          </span>
        ) : null}
      </div>
    </Card>
  );
}
