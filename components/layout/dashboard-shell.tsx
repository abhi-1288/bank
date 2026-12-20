"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Activity,
  Building2,
  ChevronDown,
  Clock3,
  FileText,
  LayoutDashboard,
  LogOut,
  Menu,
  ShieldCheck,
  UserRound,
  Users,
  Wallet,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { Portal } from "@/lib/rbac/permissions";
import { NAV_ITEMS, PORTAL_META, type IconName, type NavItem } from "@/components/layout/nav-config";

const ICONS: Record<IconName, typeof LayoutDashboard> = {
  dashboard: LayoutDashboard,
  building: Building2,
  users: Users,
  shield: ShieldCheck,
  activity: Activity,
  wallet: Wallet,
  user: UserRound,
  clock: Clock3,
  file: FileText,
};

export interface ShellUser {
  displayName: string;
  email: string;
  tenantName: string;
  tenantCode: string | null;
  roleCodes: string[];
}

export function DashboardShell({
  portal,
  user,
  permissions,
  title,
  subtitle,
  children,
  actions,
}: {
  portal: Portal;
  user: ShellUser;
  permissions: string[];
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  actions?: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const pathname = usePathname();
  const router = useRouter();
  const meta = PORTAL_META[portal];
  const items = NAV_ITEMS[portal].filter(
    (item) => !item.permission || permissions.includes(item.permission),
  );
  const initials = user.displayName
    .split(" ")
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();

  async function logout() {
    await fetch("/api/v1/auth/logout", { method: "POST" });
    router.replace("/login");
    router.refresh();
  }

  const nav = (list: NavItem[]) => (
    <nav className="space-y-1" aria-label={`${meta.label} navigation`}>
      {list.map((item) => {
        const Icon = ICONS[item.icon];
        const active = pathname === item.href || (item.href !== meta.base && pathname.startsWith(`${item.href}/`));
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={() => setOpen(false)}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors",
              active
                ? "bg-brand/10 text-brand border border-brand/20"
                : "text-muted hover:bg-surface2 hover:text-ink border border-transparent",
            )}
          >
            <Icon className="size-4 shrink-0" strokeWidth={1.8} aria-hidden />
            <span className="truncate">{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );

  return (
    <div className="min-h-screen">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 flex-col border-r border-line bg-surface px-4 py-5 lg:flex">
        <Link href={meta.base} className="mb-7 flex items-center gap-3 px-2">
          <span className="grid size-10 place-items-center rounded-xl bg-brand text-sm font-bold tracking-tight text-white shadow-sm">
            B
          </span>
          <span>
            <span className="block text-sm font-bold tracking-tight text-ink">BANK APP</span>
            <span className="block text-[11px] text-muted">{meta.label}</span>
          </span>
        </Link>
        {nav(items)}
        <div className="mt-auto rounded-xl border border-line bg-surface2 p-3.5">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">Security boundary</p>
          <p className="mt-1.5 text-xs leading-relaxed text-ink">
            {portal === "PLATFORM"
              ? "No tenant financial data access."
              : "Scoped to your authenticated tenant and role."}
          </p>
        </div>
      </aside>

      <div className="lg:pl-64">
        <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-line bg-surface/90 px-4 backdrop-blur-md sm:px-6">
          <button
            type="button"
            className="grid size-10 place-items-center rounded-xl border border-line text-muted lg:hidden"
            onClick={() => setOpen((value) => !value)}
            aria-label={open ? "Close navigation" : "Open navigation"}
          >
            {open ? <X className="size-5" /> : <Menu className="size-5" />}
          </button>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <h1 className="truncate text-base font-semibold tracking-tight text-ink sm:text-lg">{title}</h1>
              <span className="hidden rounded-full border border-line bg-surface2 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-muted sm:inline">
                {meta.short}
              </span>
            </div>
            {subtitle ? <p className="truncate text-xs text-muted">{subtitle}</p> : null}
          </div>
          {actions}
          <div className="hidden items-center gap-2 rounded-xl border border-line bg-surface2 px-3 py-2 sm:flex">
            <span className="size-2 rounded-full bg-success" aria-hidden />
            <span className="text-xs font-medium text-muted">{user.tenantName}</span>
          </div>
          <div className="relative">
            <button
              type="button"
              onClick={() => setAccountOpen((value) => !value)}
              className="flex items-center gap-2 rounded-xl border border-line bg-surface px-2 py-1.5"
              aria-expanded={accountOpen}
            >
              <span className="grid size-8 place-items-center rounded-lg bg-brand/10 text-xs font-bold text-brand">
                {initials}
              </span>
              <ChevronDown className="size-4 text-muted" aria-hidden />
            </button>
            {accountOpen ? (
              <div className="absolute right-0 top-12 z-50 w-64 rounded-xl border border-line bg-surface p-3 shadow-xl">
                <p className="truncate text-sm font-semibold text-ink">{user.displayName}</p>
                <p className="truncate text-xs text-muted">{user.email}</p>
                <p className="mt-2 text-[11px] text-muted">
                  Roles: {user.roleCodes.length ? user.roleCodes.join(", ") : "none assigned"}
                </p>
                <button
                  type="button"
                  onClick={logout}
                  className="mt-3 flex w-full items-center gap-2 rounded-lg bg-surface2 px-3 py-2 text-sm font-medium text-danger hover:bg-danger/10"
                >
                  <LogOut className="size-4" aria-hidden /> Sign out
                </button>
              </div>
            ) : null}
          </div>
        </header>

        {open ? (
          <div className="fixed inset-0 top-16 z-20 bg-background/95 px-4 py-5 lg:hidden">
            {nav(items)}
          </div>
        ) : null}

        <main className="mx-auto w-full max-w-[1500px] px-4 py-6 sm:px-6 lg:py-8">{children}</main>

        <nav className="fixed inset-x-0 bottom-0 z-30 flex items-center justify-around border-t border-line bg-surface/95 px-2 py-2 backdrop-blur lg:hidden" aria-label="Mobile navigation">
          {items.slice(0, 4).map((item) => {
            const Icon = ICONS[item.icon];
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex min-h-11 min-w-16 flex-col items-center gap-1 rounded-lg px-2 py-1 text-[10px] font-semibold",
                  active ? "text-brand" : "text-muted",
                )}
              >
                <Icon className="size-5" strokeWidth={1.8} aria-hidden />
                {item.label}
              </Link>
            );
          })}
        </nav>
        <div className="h-16 lg:hidden" />
      </div>
    </div>
  );
}
