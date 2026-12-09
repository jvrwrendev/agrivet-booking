import { useCallback, useEffect, useState } from "react";

import { useRealtimeRefresh } from "@/hooks/use-realtime-refresh";
import { formatDateTime } from "@/lib/utils";
import type {
  NotificationItem,
  NotificationTone,
} from "@/components/shared/notification-bell";
import {
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  type ApiNotification,
} from "@/services/notification.service";

export interface AppNotification extends NotificationItem {
  href?: string | null;
  readAt?: string | null;
  createdAt: string;
  type: string;
}

function toneFor(type: string): NotificationTone {
  const normalized = type.toUpperCase();
  if (normalized.includes("ASSIGNED")) return "warning";
  if (normalized.includes("STATUS") || normalized.includes("ORDER")) return "info";
  if (normalized.includes("REGISTRATION") || normalized.includes("APPROVAL")) return "primary";
  if (normalized.includes("REJECT") || normalized.includes("DECLINE")) return "danger";
  return "primary";
}

function toAppNotification(notification: ApiNotification): AppNotification {
  return {
    id: notification.id,
    title: notification.title,
    description: notification.description ?? undefined,
    time: formatDateTime(notification.createdAt),
    tone: toneFor(notification.type),
    unread: !notification.readAt,
    href: notification.href,
    readAt: notification.readAt,
    createdAt: notification.createdAt,
    type: notification.type,
  };
}

/**
 * Server-backed notifications for the mobile shells. Read state lives in
 * PostgreSQL, and the list refreshes over the realtime connection.
 */
export function useNotifications() {
  const [items, setItems] = useState<AppNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      const result = await listNotifications({ page: 1, pageSize: 50 });
      setItems(result.items.map(toAppNotification));
      setUnreadCount(result.unreadCount ?? 0);
      setError(null);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not load notifications.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- state is set asynchronously after the request resolves
    void refresh();
  }, [refresh]);

  useRealtimeRefresh("notifications", () => {
    void refresh();
  });

  const markRead = useCallback(
    async (id: string) => {
      setItems((previous) => {
        const target = previous.find((item) => item.id === id);
        if (target?.unread) setUnreadCount((count) => Math.max(0, count - 1));
        return previous.map((item) =>
          item.id === id ? { ...item, unread: false, readAt: new Date().toISOString() } : item,
        );
      });
      try {
        await markNotificationRead(id);
      } catch {
        await refresh();
      }
    },
    [refresh],
  );

  const markAllRead = useCallback(async () => {
    setItems((previous) => previous.map((item) => ({ ...item, unread: false })));
    setUnreadCount(0);
    try {
      await markAllNotificationsRead();
    } catch {
      await refresh();
    }
  }, [refresh]);

  return {
    items,
    unreadCount,
    loading,
    error,
    refresh,
    markRead,
    markAllRead,
  };
}
