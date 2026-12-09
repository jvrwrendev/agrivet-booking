import type { NextFunction, Request, Response } from "express";

import { recordAudit } from "../modules/audit-logs/audit-logs.service.js";
import { publishDataChange } from "../lib/realtime.js";
import { auditContext } from "../lib/audit-context.js";
import type { AuthenticatedRequest } from "../modules/auth/auth.types.js";

const MODULE_BY_PATH: Record<string, string> = {
  auth: "Authentication",
  users: "Users",
  branches: "Branches",
  customers: "Customers",
  categories: "Categories",
  products: "Products",
  suppliers: "Suppliers",
  inventory: "Inventory",
  bookings: "Bookings",
  "branch-orders": "Branch Orders",
  reports: "Reports",
  settings: "Settings",
  "audit-logs": "Audit Logs",
};

const ENTITY_TYPE_BY_MODULE: Record<string, string> = {
  Authentication: "Session",
  Users: "User",
  Branches: "Branch",
  Customers: "Customer",
  Categories: "Category",
  Products: "Product",
  Suppliers: "Supplier",
  Inventory: "InventoryTransaction",
  Bookings: "Booking",
  "Branch Orders": "BranchOrder",
  Reports: "Report",
  Settings: "SystemSetting",
  "Audit Logs": "AuditLog",
};

const MUTATING_METHODS = new Set(["POST", "PATCH", "PUT", "DELETE"]);

/** Auth noise is covered by the dedicated Login History tab. */
const SKIPPED_PATHS = [
  "/api/v1/auth/login",
  "/api/v1/auth/logout",
  "/api/v1/auth/register",
  "/api/v1/auth/status",
  "/api/v1/auth/verify-email",
  "/api/v1/auth/verify-email/resend",
  "/api/v1/auth/realtime-token",
  "/api/v1/agent-locations",
  "/api/v1/notifications",
];

function pathModule(pathname: string): string | null {
  const match = pathname.match(/\/api\/v1\/([^/]+)/);
  return match?.[1] ? (MODULE_BY_PATH[match[1]] ?? null) : null;
}

function actionFor(method: string, pathname: string): string {
  if (pathname.includes("/status")) return "Status Change";
  if (pathname.includes("/assign")) return "Assign";
  if (pathname.includes("/discount")) return "Discount";
  if (pathname.includes("/approve")) return "Approve";
  if (pathname.includes("/reject") || pathname.includes("/decline")) return "Reject";
  if (pathname.includes("/commit")) return "Stock Commit";
  if (pathname.includes("/release")) return "Stock Release";
  if (pathname.includes("/bulk-delete")) return "Delete";
  if (method === "POST") return "Create";
  if (method === "PATCH" || method === "PUT") return "Update";
  if (method === "DELETE") return "Delete";
  return "Change";
}

function entityIdFrom(req: Request): string | null {
  for (const value of Object.values(req.params)) {
    if (typeof value === "string" && value.length > 0) return value;
  }
  return null;
}

function describe(
  action: string,
  module: string,
  pathname: string,
  statusCode: number,
): string {
  const outcome = statusCode >= 400 ? "failed" : "succeeded";
  const resource = pathname
    .replace(/^\/api\/v1\//, "")
    .split("/")
    .filter(Boolean)
    .slice(0, 2)
    .join("/");
  return `${action} on ${module}${resource ? ` (${resource})` : ""} ${outcome}`;
}

/**
 * Records every successful or failed mutating API call. The record is written
 * after the response finishes, so it never observes an uncommitted business
 * transaction. High-risk services additionally write audit rows inside their
 * own transaction via recordAudit(..., tx).
 */
export function auditMiddleware(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  if (!MUTATING_METHODS.has(req.method)) {
    next();
    return;
  }
  const pathname = req.originalUrl.split("?")[0] ?? "";
  if (SKIPPED_PATHS.some((path) => pathname === path || pathname.startsWith(`${path}/`))) {
    next();
    return;
  }
  const module = pathModule(pathname);
  if (!module) {
    next();
    return;
  }

  const context = { explicitRecorded: false };
  const originalJson = res.json.bind(res);
  let responseBody: unknown;
  res.json = function auditJson(body: unknown) {
    responseBody = body;
    return originalJson(body);
  } as Response["json"];

  res.on("finish", () => {
    // A service already recorded a detailed row inside its transaction.
    if (context.explicitRecorded && res.statusCode < 400) {
      publishDataChange({
        entity: "audit-logs",
        action: "recorded",
        roles: ["SUPER_ADMIN", "ADMIN"],
      });
      return;
    }
    const authReq = req as Partial<AuthenticatedRequest>;
    const actor = authReq.user;
    const data =
      responseBody && typeof responseBody === "object" && "data" in responseBody
        ? (responseBody as { data?: unknown }).data
        : undefined;
    const requestBody =
      req.body && typeof req.body === "object" && Object.keys(req.body).length > 0
        ? req.body
        : undefined;

    void recordAudit({
      actorId: actor?.id ?? null,
      actorName: actor?.name ?? "Anonymous",
      actorRole: actor?.role ?? null,
      action: actionFor(req.method, pathname),
      module,
      entityType: ENTITY_TYPE_BY_MODULE[module] ?? null,
      entityId: entityIdFrom(req),
      description: describe(
        actionFor(req.method, pathname),
        module,
        pathname,
        res.statusCode,
      ),
      status: res.statusCode >= 400 ? "FAILED" : "SUCCESS",
      newValues: data ?? requestBody,
      ipAddress: req.ip,
      userAgent: req.headers["user-agent"] ?? null,
      metadata: {
        method: req.method,
        path: pathname,
        statusCode: res.statusCode,
      },
    })
      .then(() => {
        publishDataChange({
          entity: "audit-logs",
          action: "recorded",
          roles: ["SUPER_ADMIN", "ADMIN"],
        });
      })
      .catch((error) => {
        console.error("Failed to write audit log:", error);
      });
  });

  auditContext.run(context, () => next());
}
