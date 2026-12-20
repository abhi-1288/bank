"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Activity,
  AlertTriangle,
  ArrowLeftRight,
  Banknote,
  BookOpen,
  Briefcase,
  Building2,
  CheckSquare,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Code2,
  CreditCard,
  FileBarChart2,
  FileText,
  Languages,
  Landmark,
  Layers,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Settings,
  ShieldCheck,
  Sun,
  UserRound,
  Users,
  Wallet,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { Portal } from "@/lib/rbac/permissions";
import { useApp } from "@/components/providers/app-providers";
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
  layers: Layers,
  book: BookOpen,
  chart: FileBarChart2,
  alert: AlertTriangle,
  creditCard: CreditCard,
  banknote: Banknote,
  arrowLeftRight: ArrowLeftRight,
  landmark: Landmark,
  settings: Settings,
  checkSquare: CheckSquare,
  code: Code2,
  briefcase: Briefcase,
};

export interface ShellUser {
  displayName: string;
  email: string;
  tenantName: string;
  tenantCode: string | null;
  roleCodes: string[];
}

const EMPLOYEE_TIMEOUT_MS = 15 * 60 * 1000;
const WARNING_BEFORE_MS = 60 * 1000;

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
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [timeoutWarning, setTimeoutWarning] = useState(false);
  const lastActivityRef = useRef<number>(0);
  const pathname = usePathname();
  const router = useRouter();
  const { theme, toggleTheme, locale, setLocale, t } = useApp();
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

  // Real 15-minute employee session inactivity monitor
  useEffect(() => {
    if (portal === "CUSTOMER") return;
    lastActivityRef.current = Date.now();
    const reset = () => {
      lastActivityRef.current = Date.now();
      setTimeoutWarning(false);
    };
    const events = ["mousedown", "keydown", "scroll", "touchstart"];
    for (const ev of events) window.addEventListener(ev, reset, { passive: true });
    const interval = setInterval(() => {
      const idle = Date.now() - lastActivityRef.current;
      if (idle >= EMPLOYEE_TIMEOUT_MS) {
        void logout();
      } else if (idle >= EMPLOYEE_TIMEOUT_MS - WARNING_BEFORE_MS) {
        setTimeoutWarning(true);
      }
    }, 15_000);
    return () => {
      for (const ev of events) window.removeEventListener(ev, reset);
      clearInterval(interval);
    };
  });

  const renderLabel = (item: NavItem) =>
    item.labelKey ? t.nav[item.labelKey] : item.label;

  const navList = (list: NavItem[], isCompact = false) => (
    <nav className="space-y-1" aria-label={`${t.portals[portal]} navigation`}>
      {list.map((item) => {
        const Icon = ICONS[item.icon];
        const active =
          pathname === item.href ||
          (item.href !== meta.base && item.href !== "/api-docs" && pathname.startsWith(`${item.href}/`));
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={() => setMobileOpen(false)}
            aria-current={active ? "page" : undefined}
            title={isCompact ? renderLabel(item) : undefined}
            className={cn(
              "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium whitespace-nowrap transition-colors",
              isCompact && "justify-center px-2",
              active
                ? "bg-brand text-white"
                : "text-muted hover:bg-surface2 hover:text-ink",
            )}
          >
            <Icon className="size-4 shrink-0" strokeWidth={1.8} aria-hidden />
            {!isCompact ? <span className="truncate">{renderLabel(item)}</span> : null}
          </Link>
        );
      })}
    </nav>
  );

  return (
    <div className="min-h-screen bg-background text-ink">
      {/* Desktop collapsible sidebar */}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-40 hidden flex-col border-r border-line bg-surface transition-all duration-150 lg:flex",
          collapsed ? "w-[72px] px-2.5 py-4" : "w-64 px-4 py-5",
        )}
      >
        <div className={cn("mb-6 flex items-center justify-between gap-2", collapsed && "justify-center")}>
          <Link href={meta.base} className="flex min-w-0 items-center gap-2.5">
            <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-brand text-xs font-bold tracking-tight text-white">
              BA
            </span>
            {!collapsed ? (
              <span className="min-w-0">
                <span className="block truncate text-sm font-bold tracking-tight text-ink">{t.appName}</span>
                <span className="block truncate text-[11px] text-muted">{t.portals[portal]}</span>
              </span>
            ) : null}
          </Link>
          {!collapsed ? (
            <button
              type="button"
              onClick={() => setCollapsed(true)}
              className="rounded-md p-1 text-muted hover:bg-surface2 hover:text-ink"
              aria-label="Collapse sidebar"
            >
              <ChevronLeft className="size-4" />
            </button>
          ) : null}
        </div>

        <div className="scroll-thin flex-1 overflow-y-auto">{navList(items, collapsed)}</div>

        {collapsed ? (
          <button
            type="button"
            onClick={() => setCollapsed(false)}
            className="mx-auto mt-4 rounded-md p-2 text-muted hover:bg-surface2 hover:text-ink"
            aria-label="Expand sidebar"
          >
            <ChevronRight className="size-4" />
          </button>
        ) : (
          <div className="mt-4 border-t border-line pt-4">
            <p className="text-[11px] font-medium text-muted">
              {user.tenantName}
            </p>
            <p className="mt-1 text-[11px] leading-relaxed text-muted">
              {portal === "PLATFORM"
                ? "Platform scope · no customer balance access"
                : portal === "CUSTOMER"
                  ? "Encrypted sandbox session"
                  : "15-min inactivity lock active"}
            </p>
          </div>
        )}
      </aside>

      <div className={cn("transition-all duration-150", collapsed ? "lg:pl-[72px]" : "lg:pl-64")}>
        <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-line bg-surface/95 px-4 backdrop-blur sm:px-6">
          <button
            type="button"
            className="grid size-10 shrink-0 place-items-center rounded-lg border border-line text-muted lg:hidden"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label={mobileOpen ? "Close navigation" : "Open navigation"}
          >
            {mobileOpen ? <X className="size-5" /> : <Menu className="size-5" />}
          </button>

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 text-xs text-muted">
              <span className="hidden truncate sm:inline">{t.portals[portal]}</span>
              <span className="hidden sm:inline" aria-hidden>/</span>
              <h1 className="truncate text-sm font-semibold text-ink sm:text-base">{title}</h1>
            </div>
            {subtitle ? <p className="truncate text-xs text-muted">{subtitle}</p> : null}
          </div>

          <div className="hidden items-center gap-2 md:flex">{actions}</div>

          {/* Language Switcher EN / HI */}
          <button
            type="button"
            onClick={() => setLocale(locale === "en" ? "hi" : "en")}
            className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg border border-line bg-surface2 px-2.5 text-xs font-semibold text-ink hover:bg-surface whitespace-nowrap"
            aria-label="Switch language"
          >
            <Languages className="size-3.5 text-muted" aria-hidden />
            {locale === "en" ? "हिंदी" : "EN"}
          </button>

          {/* Theme Switcher Light / Dark */}
          <button
            type="button"
            onClick={toggleTheme}
            className="grid size-9 shrink-0 place-items-center rounded-lg border border-line bg-surface2 text-ink hover:bg-surface"
            aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
          >
            {theme === "dark" ? <Sun className="size-4" /> : <Moon className="size-4" />}
          </button>

          {/* Account Menu */}
          <div className="relative shrink-0">
            <button
              type="button"
              onClick={() => setAccountOpen((v) => !v)}
              className="flex h-9 items-center gap-2 rounded-lg border border-line bg-surface px-2"
              aria-expanded={accountOpen}
            >
              <span className="grid size-6 place-items-center rounded bg-brand/10 text-[11px] font-bold text-brand">
                {initials}
              </span>
              <span className="hidden max-w-[120px] truncate text-xs font-medium text-ink sm:inline">
                {user.displayName}
              </span>
              <ChevronDown className="size-3.5 text-muted" aria-hidden />
            </button>
            {accountOpen ? (
              <div className="absolute right-0 top-11 z-50 w-64 rounded-xl border border-line bg-surface p-3 shadow-lg">
                <p className="truncate text-sm font-semibold text-ink">{user.displayName}</p>
                <p className="truncate text-xs text-muted">{user.email}</p>
                <p className="mt-2 border-t border-line pt-2 text-[11px] text-muted">
                  {user.tenantName}
                  {user.roleCodes.length ? ` · ${user.roleCodes[0]}` : ""}
                </p>
                <div className="mt-2 flex flex-col gap-1">
                  <Link
                    href="/api-docs"
                    onClick={() => setAccountOpen(false)}
                    className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-ink hover:bg-surface2"
                  >
                    <Code2 className="size-3.5 text-muted" aria-hidden /> {t.nav.apiDocs}
                  </Link>
                  <button
                    type="button"
                    onClick={logout}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-danger hover:bg-danger/10"
                  >
                    <LogOut className="size-3.5" aria-hidden /> {t.actions.signOut}
                  </button>
                </div>
              </div>
            ) : null}
          </div>
        </header>

        {/* Quiet sandbox bar */}
        <div className="no-print border-b border-line bg-surface2/60 px-4 py-1.5 text-[11px] text-muted sm:px-6">
          {t.sandboxNotice}
        </div>

        {/* Mobile navigation drawer */}
        {mobileOpen ? (
          <div className="fixed inset-0 top-16 z-30 bg-surface px-4 py-5 lg:hidden">
            {navList(items, false)}
            <div className="mt-4">{actions}</div>
          </div>
        ) : null}

        <main className="mx-auto w-full max-w-[1440px] px-4 py-6 sm:px-6 lg:py-8">{children}</main>

        {/* Mobile bottom navigation */}
        <nav
          className="fixed inset-x-0 bottom-0 z-30 flex h-16 items-center justify-around border-t border-line bg-surface px-1 lg:hidden"
          aria-label="Mobile navigation"
        >
          {items.slice(0, 4).map((item) => {
            const Icon = ICONS[item.icon];
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex min-h-11 min-w-14 flex-col items-center justify-center gap-1 rounded-lg px-2 py-1 text-[10px] font-medium whitespace-nowrap",
                  active ? "text-brand" : "text-muted",
                )}
              >
                <Icon className="size-4" strokeWidth={1.8} aria-hidden />
                <span className="max-w-[70px] truncate">{renderLabel(item)}</span>
              </Link>
            );
          })}
        </nav>
        <div className="h-16 lg:hidden" />
      </div>

      {/* Employee 15-min inactivity timeout modal */}
      {timeoutWarning ? (
        <div className="fixed inset-0 z-[70] grid place-items-center bg-black/50 p-4">
          <div className="panel max-w-sm p-6">
            <h2 className="text-base font-semibold text-ink">{t.auth.sessionTimeout}</h2>
            <p className="mt-2 text-sm text-muted">{t.auth.sessionLockMessage}</p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={logout}
                className="rounded-lg border border-line px-3 py-2 text-xs font-semibold text-danger hover:bg-danger/10"
              >
                {t.actions.signOut}
              </button>
              <button
                type="button"
                onClick={() => {
                  lastActivityRef.current = Date.now();
                  setTimeoutWarning(false);
                }}
                className="rounded-lg bg-brand px-3 py-2 text-xs font-semibold text-white hover:bg-brandstrong"
              >
                {t.auth.staySignedIn}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
