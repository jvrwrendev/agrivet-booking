import {
  ApiError,
  getBearerToken,
  isSessionInvalid,
  notifyUnauthorized,
  request,
  waitForSessionCheck,
} from "@/lib/api-client";
import type {
  AccountStatusHistoryEntry,
  AuditExportFormat,
  AuditExportScope,
  AuditListParams,
  AuditLog,
  AuditPage,
  LoginHistoryEntry,
} from "@/types/audit";

const API_BASE = import.meta.env.VITE_API_BASE_URL || "/api/v1";

function query(params: AuditListParams): Record<string, string | number | undefined> {
  return {
    page: params.page,
    pageSize: params.pageSize,
    search: params.search?.trim() || undefined,
    module: params.module && params.module !== "all" ? params.module : undefined,
    action: params.action && params.action !== "all" ? params.action : undefined,
    status: params.status && params.status !== "all" ? params.status : undefined,
    success: params.success && params.success !== "all" ? params.success : undefined,
    from: params.from,
    to: params.to,
    sortBy: params.sortBy,
    sortOrder: params.sortOrder,
  };
}

export function listAuditEvents(
  params: AuditListParams,
): Promise<AuditPage<AuditLog>> {
  return request<AuditPage<AuditLog>>("/audit-logs", { query: query(params) });
}

export function listLoginHistory(
  params: AuditListParams,
): Promise<AuditPage<LoginHistoryEntry>> {
  return request<AuditPage<LoginHistoryEntry>>("/audit-logs/login-history", {
    query: query(params),
  });
}

export function listAccountStatusHistory(
  params: AuditListParams,
): Promise<AuditPage<AccountStatusHistoryEntry>> {
  return request<AuditPage<AccountStatusHistoryEntry>>(
    "/audit-logs/account-status",
    { query: query(params) },
  );
}

function filenameFromHeader(header: string | null, fallback: string): string {
  if (!header) return fallback;
  const match = /filename="?([^"]+)"?/i.exec(header);
  return match?.[1] ?? fallback;
}

export async function downloadAuditExport(options: {
  scope: AuditExportScope;
  format: AuditExportFormat;
  filters?: AuditListParams;
}): Promise<void> {
  await waitForSessionCheck();
  if (isSessionInvalid()) {
    throw new ApiError(
      401,
      "SESSION_EXPIRED",
      "Your session has expired. Please sign in again.",
    );
  }

  const search = new URLSearchParams({
    scope: options.scope,
    format: options.format,
  });
  for (const [key, value] of Object.entries(query(options.filters ?? {}))) {
    if (value !== undefined && value !== "") search.set(key, String(value));
  }

  const token = getBearerToken();
  const response = await fetch(
    `${API_BASE}/audit-logs/export?${search.toString()}`,
    {
      credentials: "include",
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    },
  );

  if (response.status === 401) notifyUnauthorized();
  if (!response.ok) {
    let message = `Export failed (HTTP ${response.status})`;
    try {
      const payload = (await response.json()) as {
        error?: { message?: string };
      };
      message = payload.error?.message ?? message;
    } catch {
      // Keep the HTTP fallback if the response is not JSON.
    }
    throw new ApiError(
      response.status,
      "AUDIT_EXPORT_FAILED",
      message,
    );
  }

  const blob = await response.blob();
  const filename = filenameFromHeader(
    response.headers.get("Content-Disposition"),
    `agrivet-audit-${options.scope}.${options.format}`,
  );
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1_000);
}
