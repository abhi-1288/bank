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
  const styles = {
    brand: {
      icon: "bg-[#134e9b]/10 text-[#134e9b] dark:bg-blue-500/15 dark:text-blue-300",
      bar: "from-[#0b2545] to-[#134e9b]",
    },
    success: {
      icon: "bg-emerald-500/10 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300",
      bar: "from-emerald-600 to-teal-500",
    },
    warning: {
      icon: "bg-amber-500/10 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300",
      bar: "from-amber-500 to-orange-500",
    },
    danger: {
      icon: "bg-rose-500/10 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300",
      bar: "from-rose-600 to-red-500",
    },
  }[tone];

  return (
    <Card className="relative overflow-hidden p-5">
      <div className={`absolute inset-x-0 top-0 h-1 bg-gradient-to-r ${styles.bar} opacity-80`} aria-hidden />
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">{label}</p>
          <p className="tabular mt-2 truncate text-2xl font-bold tracking-tight text-ink">{value}</p>
          {hint ? <p className="mt-1.5 text-xs text-muted">{hint}</p> : null}
        </div>
        {icon ? (
          <span className={`grid size-11 shrink-0 place-items-center rounded-xl ${styles.icon}`}>
            {icon}
          </span>
        ) : null}
      </div>
    </Card>
  );
}
