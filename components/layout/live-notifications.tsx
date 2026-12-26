"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { Portal } from "@/lib/rbac/permissions";
import type {
  LiveNotificationCounts,
  LiveNotificationSnapshot,
  LiveNotificationView,
} from "@/lib/notifications/types";

interface LiveNotificationsContextValue {
  counts: LiveNotificationCounts;
  notifications: LiveNotificationView[];
  unreadCount: number;
  connected: boolean;
  lastUpdatedAt: string | null;
  markAllRead: () => void;
  markRead: (id: string) => void;
}

const EMPTY_COUNTS: LiveNotificationCounts = {
  approvals: 0,
  kyc: 0,
  serviceRequests: 0,
  notifications: 0,
};

const LiveNotificationsContext = createContext<LiveNotificationsContextValue>({
  counts: EMPTY_COUNTS,
  notifications: [],
  unreadCount: 0,
  connected: false,
  lastUpdatedAt: null,
  markAllRead: () => {},
  markRead: () => {},
});

export function useLiveNotifications() {
  return useContext(LiveNotificationsContext);
}

export function LiveNotificationsProvider({ portal, children }: { portal: Portal; children: React.ReactNode }) {
  const storageKey = `bankapp:read-notifications:${portal}`;
  const [snapshot, setSnapshot] = useState<LiveNotificationSnapshot | null>(null);
  const [connected, setConnected] = useState(false);
  const [readIds, setReadIds] = useState<string[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      const raw = window.localStorage.getItem(storageKey);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === "string") : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    const source = new EventSource("/api/v1/notifications/stream");
    const onSnapshot = (event: MessageEvent) => {
      try {
        setSnapshot(JSON.parse(event.data) as LiveNotificationSnapshot);
        setConnected(true);
      } catch {
        // ignore malformed event
      }
    };
    source.addEventListener("snapshot", onSnapshot as EventListener);
    source.addEventListener("update", onSnapshot as EventListener);
    source.onopen = () => setConnected(true);
    source.onerror = () => setConnected(false);

    return () => {
      source.removeEventListener("snapshot", onSnapshot as EventListener);
      source.removeEventListener("update", onSnapshot as EventListener);
      source.close();
    };
  }, []);

  const persistRead = useCallback(
    (ids: string[]) => {
      setReadIds(ids);
      try {
        window.localStorage.setItem(storageKey, JSON.stringify(ids));
      } catch {
        // ignore storage errors
      }
    },
    [storageKey],
  );

  const readSet = useMemo(() => new Set(readIds), [readIds]);
  const notifications = useMemo<LiveNotificationView[]>(
    () => (snapshot?.notifications ?? []).map((n) => ({ ...n, read: readSet.has(n.id) })),
    [snapshot, readSet],
  );
  const unreadCount = useMemo(() => notifications.filter((n) => !n.read).length, [notifications]);

  const markAllRead = useCallback(() => {
    persistRead([...new Set([...readIds, ...notifications.map((n) => n.id)])]);
  }, [notifications, persistRead, readIds]);

  const markRead = useCallback(
    (id: string) => {
      if (!readIds.includes(id)) persistRead([...readIds, id]);
    },
    [persistRead, readIds],
  );

  const counts: LiveNotificationCounts = useMemo(
    () => ({
      approvals: snapshot?.counts.approvals ?? 0,
      kyc: snapshot?.counts.kyc ?? 0,
      serviceRequests: snapshot?.counts.serviceRequests ?? 0,
      notifications: unreadCount,
    }),
    [snapshot, unreadCount],
  );

  const value = useMemo<LiveNotificationsContextValue>(
    () => ({
      counts,
      notifications,
      unreadCount,
      connected,
      lastUpdatedAt: snapshot?.generatedAt ?? null,
      markAllRead,
      markRead,
    }),
    [counts, notifications, unreadCount, connected, snapshot, markAllRead, markRead],
  );

  return <LiveNotificationsContext.Provider value={value}>{children}</LiveNotificationsContext.Provider>;
}
