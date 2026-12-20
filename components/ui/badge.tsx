import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

type Tone = "neutral" | "success" | "warning" | "danger" | "brand";

const tones: Record<Tone, string> = {
  neutral: "bg-surface2 text-muted border-line",
  success: "bg-success/10 text-success border-success/25",
  warning: "bg-warning/10 text-warning border-warning/25",
  danger: "bg-danger/10 text-danger border-danger/25",
  brand: "bg-brand/10 text-brand border-brand/25",
};

export function Badge({ tone = "neutral", children, className }: { tone?: Tone; children: ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold tracking-wide",
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const tone: Tone =
    /ACTIVE|APPROVED|POSTED|COMPLETED|VERIFIED/.test(status)
      ? "success"
      : /PENDING|KYC|PROVISIONING|SUSPENDED|DRAFT/.test(status)
        ? "warning"
        : /CLOSED|TERMINATED|ARCHIVED|REJECTED|FAILED/.test(status)
          ? "danger"
          : "neutral";
  return <Badge tone={tone}>{status.replaceAll("_", " ")}</Badge>;
}
