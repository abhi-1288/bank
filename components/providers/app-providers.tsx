"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { AppRouterCacheProvider } from "@mui/material-nextjs/v16-appRouter";
import { ThemeProvider } from "@mui/material/styles";
import MuiAlert from "@mui/material/Alert";
import AlertTitle from "@mui/material/AlertTitle";
import IconButton from "@mui/material/IconButton";
import CloseRounded from "@mui/icons-material/CloseRounded";
import { buildBankMuiTheme } from "@/components/providers/mui-theme";
import { TRANSLATIONS, type Dictionary, type Locale } from "@/lib/i18n/translations";

type Theme = "light" | "dark";
type ToastTone = "success" | "error" | "info";

interface ToastItem {
  id: number;
  tone: ToastTone;
  title: string;
  message?: string;
}

interface AppContextValue {
  theme: Theme;
  toggleTheme: () => void;
  locale: Locale;
  setLocale: (locale: Locale) => void;
  t: Dictionary;
  notify: (tone: ToastTone, title: string, message?: string) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProviders({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<Theme>("light");
  const [locale, setLocaleState] = useState<Locale>("en");
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  useEffect(() => {
    const storedTheme = localStorage.getItem("bankapp_theme") as Theme | null;
    const prefersDark = window.matchMedia?.("(prefers-color-scheme: dark)").matches;
    const nextTheme = storedTheme ?? (prefersDark ? "dark" : "light");
    document.documentElement.classList.toggle("dark", nextTheme === "dark");

    const storedLocale = localStorage.getItem("bankapp_locale") as Locale | null;
    if (storedLocale === "en" || storedLocale === "hi") {
      document.documentElement.lang = storedLocale;
    }

    queueMicrotask(() => {
      setTheme(nextTheme);
      if (storedLocale === "en" || storedLocale === "hi") {
        setLocaleState(storedLocale);
      }
    });
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next: Theme = prev === "dark" ? "light" : "dark";
      localStorage.setItem("bankapp_theme", next);
      document.documentElement.classList.toggle("dark", next === "dark");
      return next;
    });
  }, []);

  const setLocale = useCallback((next: Locale) => {
    setLocaleState(next);
    localStorage.setItem("bankapp_locale", next);
    document.documentElement.lang = next;
  }, []);

  const dismissToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const notify = useCallback((tone: ToastTone, title: string, message?: string) => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev.slice(-3), { id, tone, title, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 4500);
  }, []);

  const muiTheme = useMemo(() => buildBankMuiTheme(theme), [theme]);

  return (
    <AppRouterCacheProvider options={{ key: "mui" }}>
      <ThemeProvider theme={muiTheme}>
        <AppContext.Provider
          value={{
            theme,
            toggleTheme,
            locale,
            setLocale,
            t: TRANSLATIONS[locale],
            notify,
          }}
        >
          {children}
          <div
            className="no-print pointer-events-none fixed bottom-20 right-4 z-[1400] flex w-full max-w-sm flex-col gap-2 sm:bottom-5"
            aria-live="polite"
          >
            {toasts.map((toast) => (
              <MuiAlert
                key={toast.id}
                severity={toast.tone}
                variant="filled"
                elevation={6}
                className="pointer-events-auto rounded-xl"
                action={
                  <IconButton
                    size="small"
                    color="inherit"
                    onClick={() => dismissToast(toast.id)}
                    aria-label="Dismiss notification"
                  >
                    <CloseRounded fontSize="small" />
                  </IconButton>
                }
              >
                <AlertTitle sx={{ fontWeight: 700, fontSize: 13, mb: toast.message ? 0.25 : 0 }}>
                  {toast.title}
                </AlertTitle>
                {toast.message ? <span className="text-xs opacity-95">{toast.message}</span> : null}
              </MuiAlert>
            ))}
          </div>
        </AppContext.Provider>
      </ThemeProvider>
    </AppRouterCacheProvider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside AppProviders");
  return ctx;
}
