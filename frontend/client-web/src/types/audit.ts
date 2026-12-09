export interface AuditLog {
  id: string;
  actorId: string | null;
  actorName: string;
  actorRole: string | null;
  action: string;
  module: string;
  entityType: string | null;
  entityId: string | null;
  description: string;
  status: string;
  previousValues: unknown;
  newValues: unknown;
  ipAddress: string | null;
  userAgent: string | null;
  metadata: unknown;
  createdAt: string;
}

export interface AuditSummary {
  total: number;
  today: number;
  success: number;
  failed: number;
}

export interface AuditPage<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  summary: AuditSummary;
}

export interface LoginHistoryEntry {
  id: string;
  userId: string | null;
  email: string;
  success: boolean;
  reason: string | null;
  sessionId: string | null;
  ipAddress: string | null;
  userAgent: string | null;
  createdAt: string;
  user?: { id: string; name: string; role: string } | null;
}

export interface AccountStatusHistoryEntry {
  id: string;
  userId: string;
  previousStatus: string | null;
  status: string;
  reason: string | null;
  actorId: string | null;
  actorName: string | null;
  createdAt: string;
  user: { id: string; name: string; email: string; role: string };
}

export interface AuditListParams {
  page?: number;
  pageSize?: number;
  search?: string;
  module?: string;
  action?: string;
  status?: string;
  success?: string;
  from?: string;
  to?: string;
  sortBy?: string;
  sortOrder?: "asc" | "desc";
}

export type AuditExportScope = "audit" | "login" | "status";
export type AuditExportFormat = "csv" | "pdf";

export type AuditModule =
  | "Authentication"
  | "Products"
  | "Categories"
  | "Inventory"
  | "Bookings"
  | "Branch Orders"
  | "Customers"
  | "Agents"
  | "Branches"
  | "Users"
  | "Settings"
  | "Reports"
  | "Audit Logs";

export type AuditAction =
  | "Create"
  | "Update"
  | "Delete"
  | "Status Change"
  | "Assign"
  | "Reassign"
  | "Discount"
  | "Approve"
  | "Reject"
  | "Received"
  | "Return to Review"
  | "Stock Commit"
  | "Stock Release"
  | "Export";
