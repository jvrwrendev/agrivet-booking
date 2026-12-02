export interface AuditLog {
  id: string;
  actorId: string | null;
  actorName: string;
  action: string;
  module: string;
  entityType: string | null;
  entityId: string | null;
  description: string;
  ipAddress: string | null;
  userAgent: string | null;
  metadata: unknown;
  timestamp: string;
}

export type AuditModule =
  | "Authentication"
  | "Products"
  | "Categories"
  | "Inventory"
  | "Bookings"
  | "Customers"
  | "Agents"
  | "Branches"
  | "Users"
  | "Settings"
  | "Reports";

export type AuditAction =
  | "Create"
  | "Update"
  | "Delete"
  | "Login"
  | "Logout"
  | "Approve"
  | "Reject"
  | "Cancel"
  | "View"
  | "Export";