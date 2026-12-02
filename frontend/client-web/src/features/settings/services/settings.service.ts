import { request } from "@/lib/api-client";

export interface SettingsSnapshot {
  general: {
    businessName: string;
    contactNumber: string;
    email: string;
    address: string;
    currency: "PHP";
    timezone: string;
    logo: string | null;
  };
  booking: {
    autoConfirm: boolean;
    allowCancellation: boolean;
    cancellationWindowHours: number;
    requireDeposit: boolean;
    depositPercent: number;
  };
  inventory: {
    lowStockThreshold: number;
    enableReservations: boolean;
    enableTransfers: boolean;
    autoReorder: boolean;
  };
  system: {
    enableNotifications: boolean;
    enableEmails: boolean;
    maintenanceMode: boolean;
    debugMode: boolean;
  };
  tracking: {
    onlineThresholdSeconds: number;
    inactiveThresholdMinutes: number;
    futureToleranceMinutes: number;
    duplicateSuppressionSeconds: number;
    updateRateLimitPerMinute: number;
    historyDefaultLimit: number;
    historyMaxLimit: number;
  };
  appearance: {
    theme: "light" | "dark" | "system";
    sidebarCollapsed: boolean;
    compactMode: boolean;
  };
  version: number;
  updatedAt: string | null;
  updatedBy: string | null;
}

export async function getSettings() {
  const res = await request<{ settings: SettingsSnapshot }>("/settings");
  return res.settings;
}

export async function updateSettingsSection(
  section: keyof Omit<SettingsSnapshot, "version" | "updatedAt" | "updatedBy">,
  values: unknown,
  version: number,
) {
  const res = await request<{ settings: SettingsSnapshot }>("/settings", {
    method: "PATCH",
    body: JSON.stringify({ section, values, version }),
  });
  return res.settings;
}

export async function getSystemInfo() {
  const res = await request<{ system: any }>("/settings/system-info");
  return res.system;
}

export async function listAuditLogs(params?: Record<string, string>) {
  const qs = params ? "?" + new URLSearchParams(params).toString() : "";
  return request<any>(`/audit-logs${qs}`);
}

export async function getLoginHistory(params?: Record<string, string>) {
  const qs = params ? "?" + new URLSearchParams(params).toString() : "";
  const res = await request<any>(`/auth/login-history/me${qs}`);
  return res;
}

export async function getAllLoginHistory(params?: Record<string, string>) {
  const qs = params ? "?" + new URLSearchParams(params).toString() : "";
  const res = await request<any>(`/auth/login-history${qs}`);
  return res;
}

export async function listNotifications(params?: Record<string, string>) {
  const qs = params ? "?" + new URLSearchParams(params).toString() : "";
  return request<any>(`/notifications${qs}`);
}

export async function markNotificationRead(id: string) {
  return request<any>(`/notifications/${id}/read`, { method: "PATCH" });
}

export async function markAllNotificationsRead() {
  return request<any>("/notifications/read-all", { method: "POST" });
}