"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import Avatar from "@mui/material/Avatar";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Chip from "@mui/material/Chip";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import Divider from "@mui/material/Divider";
import IconButton from "@mui/material/IconButton";
import Menu from "@mui/material/Menu";
import MenuItem from "@mui/material/MenuItem";
import Tooltip from "@mui/material/Tooltip";
import Typography from "@mui/material/Typography";
import AccountBalanceRounded from "@mui/icons-material/AccountBalanceRounded";
import AccountBalanceWalletRounded from "@mui/icons-material/AccountBalanceWalletRounded";
import AccountCircleRounded from "@mui/icons-material/AccountCircleRounded";
import AssessmentRounded from "@mui/icons-material/AssessmentRounded";
import ChevronLeftRounded from "@mui/icons-material/ChevronLeftRounded";
import ChevronRightRounded from "@mui/icons-material/ChevronRightRounded";
import CloseRounded from "@mui/icons-material/CloseRounded";
import CodeRounded from "@mui/icons-material/CodeRounded";
import CreditCardRounded from "@mui/icons-material/CreditCardRounded";
import DarkModeRounded from "@mui/icons-material/DarkModeRounded";
import DashboardRounded from "@mui/icons-material/DashboardRounded";
import DescriptionRounded from "@mui/icons-material/DescriptionRounded";
import DomainRounded from "@mui/icons-material/DomainRounded";
import FactCheckRounded from "@mui/icons-material/FactCheckRounded";
import GroupRounded from "@mui/icons-material/GroupRounded";
import LayersRounded from "@mui/icons-material/LayersRounded";
import LightModeRounded from "@mui/icons-material/LightModeRounded";
import LogoutRounded from "@mui/icons-material/LogoutRounded";
import MenuBookRounded from "@mui/icons-material/MenuBookRounded";
import MenuRounded from "@mui/icons-material/MenuRounded";
import MonitorHeartRounded from "@mui/icons-material/MonitorHeartRounded";
import PaymentsRounded from "@mui/icons-material/PaymentsRounded";
import ScheduleRounded from "@mui/icons-material/ScheduleRounded";
import SecurityRounded from "@mui/icons-material/SecurityRounded";
import SettingsRounded from "@mui/icons-material/SettingsRounded";
import SwapHorizRounded from "@mui/icons-material/SwapHorizRounded";
import TranslateRounded from "@mui/icons-material/TranslateRounded";
import WarningAmberRounded from "@mui/icons-material/WarningAmberRounded";
import WorkRounded from "@mui/icons-material/WorkRounded";
import ExpandMoreRounded from "@mui/icons-material/ExpandMoreRounded";
import LockClockRounded from "@mui/icons-material/LockClockRounded";
import SearchRounded from "@mui/icons-material/SearchRounded";
import { BankLogo } from "@/components/banking/visual-assets";
import { cn } from "@/lib/utils";
import type { Portal } from "@/lib/rbac/permissions";
import { useApp } from "@/components/providers/app-providers";
import { NAV_ITEMS, PORTAL_META, type IconName, type NavItem } from "@/components/layout/nav-config";

const MUI_ICONS: Record<IconName, typeof DashboardRounded> = {
  dashboard: DashboardRounded,
  building: DomainRounded,
  users: GroupRounded,
  shield: SecurityRounded,
  activity: MonitorHeartRounded,
  wallet: AccountBalanceWalletRounded,
  user: AccountCircleRounded,
  clock: ScheduleRounded,
  file: DescriptionRounded,
  layers: LayersRounded,
  book: MenuBookRounded,
  chart: AssessmentRounded,
  alert: WarningAmberRounded,
  creditCard: CreditCardRounded,
  banknote: PaymentsRounded,
  arrowLeftRight: SwapHorizRounded,
  landmark: AccountBalanceRounded,
  settings: SettingsRounded,
  checkSquare: FactCheckRounded,
  code: CodeRounded,
  briefcase: WorkRounded,
};

// **Design System Colors**
const DESIGN_SYSTEM = {
  primary: "#102A43",        // Navy - used for primary actions, headers
  secondary: "#1769AA",      // Secondary blue - used for links, accents
  accent: "#0D9488",         // Teal accent - used for success, highlights
  background: "#F5F7FA",     // Page background
  card: "#FFFFFF",           // Card/surface background
  mainText: "#172B4D",       // Primary text
  secondaryText: "#64748B",  // Secondary text/muted
  success: "#059669",        // Green - success states
  warning: "#D97706",        // Amber - warnings
  danger: "#DC2626",         // Red - error states
  surface: "#F9FAFB",        // Subtle surface
  border: "#E5E7EB",         // Border color
} as const;

// MUI theme customization would be applied via next-themes or CSS variables
// The design system colors are available as CSS vars or direct usage

export interface ShellUser {
  displayName: string;
  email: string;
  tenantName: string;
  tenantCode: string | null;
  roleCodes: string[];
}

const EMPLOYEE_TIMEOUT_MS = 15 * 60 * 1000;
const WARNING_BEFORE_MS = 5 * 60 * 1000;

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
  const [menuAnchor, setMenuAnchor] = useState<null | HTMLElement>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [timeoutWarning, setTimeoutWarning] = useState(false);
  const [idleRemainingSec, setIdleRemainingSec] = useState<number>(Math.floor(EMPLOYEE_TIMEOUT_MS / 1000));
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
    .join(" ")
    .toUpperCase();

  async function logout() {
    setMenuAnchor(null);
    try {
      sessionStorage.removeItem("bankapp:session");
      sessionStorage.removeItem("bankapp:lastActivity");
    } catch {
      // ignore storage errors
    }
    try {
      await fetch("/api/v1/auth/logout", { method: "POST", credentials: "include" });
    } finally {
      router.replace("/login");
      router.refresh();
    }
  }

  // Real 15-minute employee session inactivity monitor (sessionStorage-backed)
  useEffect(() => {
    if (portal === "CUSTOMER") return;

    const storageKey = "bankapp:lastActivity";
    const now = Date.now();
    const stored = Number(sessionStorage.getItem(storageKey) || "0");
    lastActivityRef.current = stored > 0 ? stored : now;
    if (!stored) sessionStorage.setItem(storageKey, String(now));

    const persistActivity = () => {
      const ts = Date.now();
      lastActivityRef.current = ts;
      sessionStorage.setItem(storageKey, String(ts));
      setTimeoutWarning(false);
      setIdleRemainingSec(Math.floor(EMPLOYEE_TIMEOUT_MS / 1000));
    };

    const events: Array<keyof WindowEventMap> = ["mousedown", "keydown", "scroll", "touchstart", "click"];
    for (const ev of events) window.addEventListener(ev, persistActivity, { passive: true });

    const tick = () => {
      const last = Number(sessionStorage.getItem(storageKey) || String(lastActivityRef.current));
      lastActivityRef.current = last;
      const idle = Date.now() - last;
      const rem = Math.max(0, Math.floor((EMPLOYEE_TIMEOUT_MS - idle) / 1000));
      setIdleRemainingSec(rem);
      if (idle >= EMPLOYEE_TIMEOUT_MS) {
        void logout();
      } else if (idle >= EMPLOYEE_TIMEOUT_MS - WARNING_BEFORE_MS) {
        setTimeoutWarning(true);
      }
    };

    tick();
    const interval = window.setInterval(tick, 1000);

    return () => {
      for (const ev of events) window.removeEventListener(ev, persistActivity);
      window.clearInterval(interval);
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [portal]);

  const renderLabel = (item: NavItem) =>
    item.labelKey ? t.nav[item.labelKey] : item.label;

  const timerLabel = `${Math.floor(idleRemainingSec / 60)}:${String(idleRemainingSec % 60).padStart(2, "0")}`;

  const navList = (list: NavItem[], isCompact = false) => (
    <nav className="space-y-1" aria-label={`${t.portals[portal]} navigation`}>
      {list.map((item) => {
        const Icon = MUI_ICONS[item.icon];
        const active =
          pathname === item.href ||
          (item.href !== meta.base && item.href !== "/api-docs" && pathname.startsWith(`${item.href}/`));
        const linkEl = (
          <Link
            key={item.href}
            href={item.href}
            onClick={() => setMobileOpen(false)}
            aria-current={active ? "page" : undefined}
            className={cn(
              "group flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] font-semibold whitespace-nowrap transition-all duration-150",
              isCompact && "justify-center px-2",
              active
                ? "bg-gradient-to-r from-[#102A43] to-[#1769AA] text-white shadow-sm dark:from-[#2563eb] dark:to-[#0D9488]"
                : "text-muted hover:bg-surface2 hover:text-ink",
            )}
          >
            <Icon
              sx={{ fontSize: 20, color: active ? "#ffffff" : "inherit", opacity: active ? 1 : 0.85 }}
              aria-hidden
            />
            {!isCompact ? <span className="truncate">{renderLabel(item)}</span> : null}
          </Link>
        );
        return isCompact ? (
          <Tooltip key={item.href} title={renderLabel(item)} placement="right" arrow>
            {linkEl}
          </Tooltip>
        ) : (linkEl);
      })}
    </nav>
  );

  return (
    <div className="min-h-screen bg-[var(--background)] text-[var(--main-text)]">
      {/* Desktop collapsible sidebar */}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-40 hidden flex-col border-r border-border bg-[var(--surface)] backdrop-blur transition-all duration-200 lg:flex",
          collapsed ? "w-[76px] px-2.5 py-5" : "w-[264px] px-4 py-5",
        )}
      >
        <div className={cn("mb-6 flex items-center justify-between gap-2", collapsed && "justify-center")}>
          <Link href={meta.base} className="flex min-w-0 items-center gap-3">
            <BankLogo initials={user.tenantCode?.slice(0, 2) || "BA"} size={38} />
            {!collapsed ? (
              <span className="min-w-0">
                <span className="block truncate text-[15px] font-bold tracking-tight text-ink">
                  {user.tenantCode ? user.tenantName : "BANK APP"}
                </span>
                <span className="block truncate text-[11px] font-medium text-accent dark:text-[var(--secondary)]">
                  {t.portals[portal]}
                </span>
              </span>
            ) : null}
          </Link>
          {!collapsed ? (
            <Tooltip title="Collapse navigation">
              <IconButton size="small" onClick={() => setCollapsed(true)} aria-label="Collapse sidebar">
                <ChevronLeftRounded fontSize="small" />
              </IconButton>
            </Tooltip>
          ) : null}
        </div>

        <div className="scroll-thin flex-1 overflow-y-auto pr-0.5">{navList(items, collapsed)}</div>

        {collapsed ? (
          <div className="mt-4 flex justify-center">
            <Tooltip title="Expand navigation" placement="right">
              <IconButton size="small" onClick={() => setCollapsed(false)} aria-label="Expand sidebar">
                <ChevronRightRounded fontSize="small" />
              </IconButton>
            </Tooltip>
          </div>
        ) : (
          <div className="mt-4 rounded-xl border border-border bg-[var(--card)] p-3.5">
            <p className="truncate text-xs font-semibold text-ink">{user.tenantName}</p>
            <div className="mt-1.5 flex items-center gap-1.5 text-[11px] text-muted">
              <LockClockRounded sx={{ fontSize: 14, color: "var(--accent)" }} />
              <span>
                {portal === "PLATFORM"
                  ? "Platform scope · no balance access"
                  : portal === "CUSTOMER"
                    ? "Encrypted banking session"
                    : `Auto-lock in ${timerLabel}`}
              </span>
            </div>
          </div>
        )}
      </aside>

      <div className={cn("transition-all duration-200", collapsed ? "lg:pl-[76px]" : "lg:pl-[264px]")}>
        <header className="sticky top-0 z-30 flex h-[68px] items-center gap-3 border-b border-border bg-[var(--surface)] px-4 backdrop-blur-md sm:px-6">
          <IconButton
            className="lg:!hidden"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label={mobileOpen ? "Close navigation" : "Open navigation"}
          >
            {mobileOpen ? <CloseRounded /> : <MenuRounded />}
          </IconButton>

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 text-xs text-muted">
              <span className="hidden truncate font-medium sm:inline">{t.portals[portal]}</span>
              <span className="hidden sm:inline" aria-hidden>/</span>
              <h1 className="truncate text-[15px] font-bold tracking-tight text-ink sm:text-base">{title}</h1>
            </div>
            {subtitle ? <p className="truncate text-xs text-muted">{subtitle}</p> : null}
          </div>

          <div className="hidden items-center gap-2 md:flex">{actions}</div>

          <Tooltip title="Quick jump search">
            <IconButton
              size="small"
              onClick={() => {
                setSearchQuery("");
                setSearchOpen(true);
              }}
              aria-label="Quick jump search"
              sx={{ border: "1px solid var(--line)", borderRadius: 2.5 }}
            >
              <SearchRounded sx={{ fontSize: 18 }} />
            </IconButton>
          </Tooltip>

          {user.tenantCode ? (
            <Chip
              size="small"
              label={user.tenantCode}
              variant="outlined"
              className="!hidden font-mono !text-[11px] sm:!inline-flex"
            />
          ) : null}

          <Tooltip title="User profile">
            <IconButton
              size="small"
              onClick={(e) => setMenuAnchor(e.currentTarget)}
              aria-label="User profile"
              aria-haspopup="menu"
              aria-expanded={menuAnchor ? "true" : undefined}
              sx={{ border: "1px solid var(--line)", borderRadius: 2.5, p: 0.75, gap: 0.5 }}
            >
              <Avatar sx={{ width: 24, height: 24, fontSize: 10, fontWeight: 700, bgcolor: "primary.main" }}>
                {initials || "U"}
              </Avatar>
              <span className="hidden text-[11px] font-semibold text-ink sm:inline">Profile</span>
              <ExpandMoreRounded sx={{ fontSize: 16, color: "var(--muted)" }} />
            </IconButton>
          </Tooltip>

          <Menu
            anchorEl={menuAnchor}
            open={Boolean(menuAnchor)}
            onClose={() => setMenuAnchor(null)}
            anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
            transformOrigin={{ vertical: "top", horizontal: "right" }}
            slotProps={{ paper: { sx: { mt: 1, minWidth: 220, borderRadius: 2 } } }}
          >
            <Box sx={{ px: 2, py: 1.25 }}>
              <Typography sx={{ fontSize: 13, fontWeight: 700, color: "text.primary" }}>{user.displayName}</Typography>
              <Typography sx={{ fontSize: 11, color: "text.secondary", wordBreak: "break-word" }}>{user.email}</Typography>
              <Typography sx={{ fontSize: 11, color: "text.secondary", mt: 0.25 }}>
                {user.roleCodes.join(", ") || "No role"}
              </Typography>
            </Box>
            <Divider />
            <MenuItem
              onClick={() => {
                setMenuAnchor(null);
                void logout();
              }}
              sx={{ color: "error.main", fontWeight: 600 }}
            >
              <LogoutRounded sx={{ fontSize: 18, mr: 1 }} />
              {t.actions.signOut}
            </MenuItem>
          </Menu>

        <Tooltip title="Switch language (EN / हिंदी)">
            <IconButton
              size="small"
              onClick={() => setLocale(locale === "en" ? "hi" : "en")}
              aria-label="Switch language"
              sx={{ border: "1px solid var(--line)", borderRadius: 2.5, px: 1.2, gap: 0.5 }}
            >
              <TranslateRounded sx={{ fontSize: 17 }} />
              <span className="text-[11px] font-bold">{locale === "en" ? "हिं" : "EN"}</span>
            </IconButton>
          </Tooltip>

          <Tooltip title="Light mode">
            <IconButton
              size="small"
              onClick={toggleTheme}
              aria-label="Switch to light mode"
              sx={{ border: "1px solid var(--line)", borderRadius: 2.5 }}
            >
              {theme === "dark" ? <LightModeRounded sx={{ fontSize: 18 }} /> : <DarkModeRounded sx={{ fontSize: 18 }} />}
            </IconButton>
          </Tooltip>
        </header>

        <div className="no-print border-b border-border bg-[var(--surface)] px-4 py-1.5 text-[11px] text-muted sm:px-6">
          {t.sandboxNotice}
        </div>

        {/* Mobile drawer */}
        {mobileOpen ? (
          <div className="fixed inset-0 top-[68px] z-30 overflow-y-auto bg-[var(--surface)] px-4 py-5 lg:hidden">
            {navList(items, false)}
            <div className="mt-5">{actions}</div>
          </div>
        ) : null}

        <main className="mx-auto w-full max-w-[1440px] px-4 py-6 sm:px-6 lg:py-8">{children}</main>

        {/* Mobile bottom navigation */}
        <nav
          className="fixed inset-x-0 bottom-0 z-30 flex h-16 items-center justify-around border-t border-border bg-[var(--surface)]/95 px-1 backdrop-blur lg:hidden"
          aria-label="Mobile navigation"
        >
          {items.slice(0, 4).map((item) => {
            const Icon = MUI_ICONS[item.icon];
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex min-h-11 min-w-14 flex-col items-center justify-center gap-0.5 rounded-xl px-2 py-1 text-[10px] font-semibold whitespace-nowrap transition-colors",
                  active ? "text-primary" : "text-muted",
                )}
              >
                <Icon sx={{ fontSize: 20 }} aria-hidden />
                <span className="max-w-[72px] truncate">{renderLabel(item)}</span>
              </Link>
            );
          })}
        </nav>
        <div className="h-16 lg:hidden" />
      </div>

      {/* Quick-jump navigation search dialog */}
      <Dialog open={searchOpen} onClose={() => setSearchOpen(false)} maxWidth="xs" fullWidth>
        <DialogTitle sx={{ fontWeight: 700, pb: 1 }}>Quick jump</DialogTitle>
        <DialogContent>
          <input
            autoFocus
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter portal screens…"
            className="mb-3 h-10 w-full rounded-xl border border-line bg-surface px-3 text-sm text-ink outline-none focus:border-brand"
          />
          <div className="max-h-64 space-y-1 overflow-y-auto">
            {items
              .filter((item) => renderLabel(item).toLowerCase().includes(searchQuery.trim().toLowerCase()))
              .map((item) => {
                const Icon = MUI_ICONS[item.icon];
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setSearchOpen(false)}
                    className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-ink hover:bg-surface2"
                  >
                    <Icon sx={{ fontSize: 18, color: "var(--brand-royal)" }} />
                    <span>{renderLabel(item)}</span>
                  </Link>
                );
              })}
          </div>
        </DialogContent>
      </Dialog>

      {/* Employee 15-min inactivity timeout MUI Dialog */}
      <Dialog open={timeoutWarning} maxWidth="xs" fullWidth>
        <DialogTitle sx={{ fontWeight: 700 }}>{t.auth.sessionTimeout}</DialogTitle>
        <DialogContent>
          <p className="text-sm text-muted">{t.auth.sessionLockMessage}</p>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5 }}>
          <Button variant="outlined" color="error" onClick={logout}>
            {t.actions.signOut}
          </Button>
          <Button
            variant="contained"
            onClick={() => {
              lastActivityRef.current = Date.now();
              setTimeoutWarning(false);
              setIdleRemainingSec(900);
            }}
          >
            {t.auth.staySignedIn}
          </Button>
        </DialogActions>
      </Dialog>
    </div>
  );
}