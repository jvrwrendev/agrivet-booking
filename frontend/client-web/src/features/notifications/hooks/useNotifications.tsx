import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { AppNotification } from "@/features/notifications/types";
import { useAuth } from "@/hooks/useAuth";
import { useRealtimeRefresh } from "@/features/realtime/RealtimeProvider";
import {
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  type ApiNotification,
} from "@/features/notifications/services/notifications.service";

function toAppNotification(n: ApiNotification): AppNotification {
  const type = String(n.type || "").toUpperCase();
  const variant = type === "ORDER_ASSIGNED" ? "warning" : "info";
  return {
    id: n.id,
    title: n.title,
    description: n.description ?? "",
    timestamp: n.createdAt,
    href: n.href ?? "/bookings",
    variant,
    read: Boolean(n.readAt),
  };
}

interface NotificationsContextValue {
  notifications: AppNotification[];
  unreadCount: number;
  loading: boolean;
  markRead: (id: string) => void;
  markAllRead: () => void;
}

const NotificationsContext = createContext<NotificationsContextValue | null>(null);

export function NotificationsProvider({ children }: { children: ReactNode }) {
  const { isAuthenticated } = useAuth();
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(false);

  const refresh = useCallback(async () => {
    if (!isAuthenticated) {
      setNotifications([]);
      setUnreadCount(0);
      return;
    }
    setLoading(true);
    try {
      const res = await listNotifications({ page: 1, pageSize: 20 });
      setNotifications(res.items.map(toAppNotification));
      setUnreadCount(res.unreadCount ?? 0);
    } catch {
      // Keep existing notifications on transient errors.
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  // Push updates replace polling: the API emits a targeted notification
  // event to this user's room after the notification row is committed.
  useRealtimeRefresh("notifications", () => {
    if (isAuthenticated) void refresh();
  });

  const markRead = useCallback((id: string) => {
    setNotifications((prev) => {
      const wasUnread = prev.some((n) => n.id === id && !n.read);
      if (wasUnread) setUnreadCount((c) => Math.max(0, c - 1));
      return prev.map((n) => (n.id === id ? { ...n, read: true } : n));
    });
    void markNotificationRead(id).catch(() => { void refresh(); });
  }, [refresh]);

  const markAllRead = useCallback(() => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    setUnreadCount(0);
    void markAllNotificationsRead().catch(() => { void refresh(); });
  }, [refresh]);

  const value = useMemo(
    () => ({ notifications, unreadCount, loading, markRead, markAllRead }),
    [notifications, unreadCount, loading, markRead, markAllRead],
  );

  return <NotificationsContext.Provider value={value}>{children}</NotificationsContext.Provider>;
}

export function useNotifications(): NotificationsContextValue {
  const ctx = useContext(NotificationsContext);
  if (!ctx) throw new Error("useNotifications must be used within NotificationsProvider");
  return ctx;
}
