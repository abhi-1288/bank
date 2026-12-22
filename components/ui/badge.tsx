import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

type Tone = "neutral" | "success" | "warning" | "danger" | "brand";

const tones: Record<Tone, string> = {
  neutral: "text-muted",
  success: "text-success",
  warning: "text-warning",
  danger: "text-danger",
  brand: "text-brand",
};

export function Badge({
  tone = "neutral",
  children,
  className,
}: {
  tone?: Tone;
  children: ReactNode;
  className?: string;
}) {
  return (
    <span className={cn("inline-flex items-center whitespace-nowrap text-xs font-semibold", tones[tone], className)}>
      {children}
    </span>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const tone: Tone =
    /ACTIVE|APPROVED|POSTED|COMPLETED|VERIFIED|DISBURSED|ISSUED|DELIVERED|RESOLVED|OPEN|RECONCILED|STANDARD|ACCEPTED|LIVE/.test(
      status,
    )
      ? "success"
      : /PENDING|KYC|PROVISIONING|SUSPENDED|DRAFT|INVESTIGATING|INVITED|REQUESTED|MEDIUM|SMA|NOT_IMPLEMENTED/.test(
            status,
          )
        ? "warning"
        : /CLOSED|TERMINATED|ARCHIVED|REJECTED|FAILED|BLOCKED|FREEZE|REVERSED|HIGH|ESCALATED|LOCKED|DECEASED|CANCELLED|SUB_STANDARD/.test(
              status,
            )
          ? "danger"
          : "neutral";
  return <Badge tone={tone}>{status.replaceAll("_", " ")}</Badge>;
}
