import { request } from "@/lib/api-client";

export interface ApiNotification {
  id: string;
  recipientId: string;
  type: string;
  title: string;
  description?: string | null;
  href?: string | null;
  payload?: unknown;
  dedupeKey?: string | null;
  readAt?: string | null;
  createdAt: string;
}

export interface ListNotificationsResponse {
  items: ApiNotification[];
  total: number;
  unreadCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export function listNotifications(params?: { page?: number; pageSize?: number; unreadOnly?: boolean }) {
  return request<ListNotificationsResponse>("/notifications", {
    query: {
      page: params?.page,
      pageSize: params?.pageSize,
      unreadOnly: params?.unreadOnly ? "true" : undefined,
    },
  });
}

export function markNotificationRead(id: string) {
  return request<{ notification: ApiNotification }>(`/notifications/${encodeURIComponent(id)}/read`, {
    method: "PATCH",
  });
}

export function markAllNotificationsRead() {
  return request<{ message: string }>("/notifications/read-all", { method: "POST" });
}
