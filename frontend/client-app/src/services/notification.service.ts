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

export function listNotifications(params?: {
  page?: number;
  pageSize?: number;
  unreadOnly?: boolean;
}): Promise<ListNotificationsResponse> {
  const search = new URLSearchParams();
  if (params?.page !== undefined) search.set("page", String(params.page));
  if (params?.pageSize !== undefined) search.set("pageSize", String(params.pageSize));
  if (params?.unreadOnly) search.set("unreadOnly", "true");
  const qs = search.toString();
  return request<ListNotificationsResponse>(
    `/notifications${qs ? `?${qs}` : ""}`,
  );
}

export function markNotificationRead(
  id: string,
): Promise<{ notification: ApiNotification }> {
  return request<{ notification: ApiNotification }>(
    `/notifications/${encodeURIComponent(id)}/read`,
    { method: "PATCH" },
  );
}

export function markAllNotificationsRead(): Promise<{ message: string }> {
  return request<{ message: string }>("/notifications/read-all", {
    method: "POST",
  });
}
