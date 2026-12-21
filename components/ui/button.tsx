import type { ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

type Variant = "primary" | "secondary" | "ghost" | "danger";
type Size = "sm" | "md" | "lg";

const variants: Record<Variant, string> = {
  primary:
    "bg-gradient-to-br from-[#0b2545] to-[#134e9b] dark:from-[#2563eb] dark:to-[#1d4ed8] text-white shadow-sm hover:brightness-110 active:scale-[0.99]",
  secondary:
    "bg-surface text-ink border border-line hover:bg-surface2 hover:border-brand/30 shadow-[0_1px_2px_rgba(11,37,69,0.04)]",
  ghost: "bg-transparent text-muted hover:bg-surface2 hover:text-ink",
  danger: "bg-danger text-white shadow-sm hover:brightness-95 active:scale-[0.99]",
};

const sizes: Record<Size, string> = {
  sm: "h-9 px-3.5 text-xs",
  md: "h-10 px-4.5 text-sm",
  lg: "h-12 px-6 text-sm",
};

export function Button({
  variant = "primary",
  size = "md",
  className,
  type = "button",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: Size }) {
  return (
    <button
      type={type}
      className={cn(
        "inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl font-semibold transition-all duration-150 disabled:cursor-not-allowed disabled:opacity-50",
        variants[variant],
        sizes[size],
        className,
      )}
      {...props}
    />
  );
}
