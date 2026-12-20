"use client";

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { CheckCircle2, Info, X, XCircle } from "lucide-react";
import { TRANSLATIONS, type Dictionary, type Locale } from "@/lib/i18n/translations";
import { cn } from "@/lib/utils";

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
    setToasts((prev) => [...prev.slice(-4), { id, tone, title, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 4500);
  }, []);

  return (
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
        className="no-print pointer-events-none fixed bottom-20 right-4 z-[60] flex w-full max-w-sm flex-col gap-2 sm:bottom-5"
        aria-live="polite"
      >
        {toasts.map((toast) => {
          const Icon =
            toast.tone === "success" ? CheckCircle2 : toast.tone === "error" ? XCircle : Info;
          const toneClass =
            toast.tone === "success"
              ? "border-success/30 text-success"
              : toast.tone === "error"
                ? "border-danger/30 text-danger"
                : "border-brand/30 text-brand";
          return (
            <div
              key={toast.id}
              className={cn(
                "pointer-events-auto flex items-start gap-3 rounded-xl border bg-surface p-3.5 shadow-lg",
                toneClass,
              )}
              role="status"
            >
              <Icon className="mt-0.5 size-4 shrink-0" aria-hidden />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-ink">{toast.title}</p>
                {toast.message ? <p className="mt-0.5 text-xs text-muted">{toast.message}</p> : null}
              </div>
              <button
                type="button"
                onClick={() => dismissToast(toast.id)}
                className="rounded-md p-1 text-muted hover:bg-surface2 hover:text-ink"
                aria-label="Dismiss notification"
              >
                <X className="size-3.5" />
              </button>
            </div>
          );
        })}
      </div>
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside AppProviders");
  return ctx;
}
