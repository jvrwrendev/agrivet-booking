import type { NextFunction, Request, Response } from "express";
import type { Role } from "@prisma/client";
import { publishDataChange, type DataChangeInput } from "../lib/realtime.js";

/**
 * Which roles are allowed to see each module. Events contain no record data,
 * so clients still re-fetch through the normal authenticated, role-scoped API.
 */
const MODULE_ROLES: Record<string, Role[]> = {
  bookings: ["SUPER_ADMIN", "ADMIN", "AGENT"],
  "branch-orders": ["SUPER_ADMIN", "ADMIN", "BRANCH"],
  inventory: ["SUPER_ADMIN", "ADMIN"],
  products: ["SUPER_ADMIN", "ADMIN", "AGENT", "BRANCH"],
  categories: ["SUPER_ADMIN", "ADMIN", "AGENT", "BRANCH"],
  customers: ["SUPER_ADMIN", "ADMIN", "AGENT"],
  suppliers: ["SUPER_ADMIN", "ADMIN"],
  agents: ["SUPER_ADMIN", "ADMIN"],
  branches: ["SUPER_ADMIN", "ADMIN", "BRANCH"],
  users: ["SUPER_ADMIN", "ADMIN"],
  reports: ["SUPER_ADMIN", "ADMIN"],
  settings: ["SUPER_ADMIN", "ADMIN"],
  "audit-logs": ["SUPER_ADMIN", "ADMIN"],
};

const SKIPPED_MODULES = new Set([
  "auth",
  "notifications", // emitted directly to the recipient by the notifications service
  "agent-locations", // agent GPS uses the existing location channel
]);

function moduleFromPath(pathname: string): string | null {
  const match = pathname.match(/\/api\/v1\/([^/]+)/);
  if (!match) return null;
  return match[1] ?? null;
}

function actionFor(
  method: string,
  pathname: string,
): string | null {
  if (method === "GET" || method === "HEAD" || method === "OPTIONS") return null;
  if (pathname.includes("/status")) return "status_changed";
  if (pathname.includes("/assign")) return "assignment_changed";
  if (pathname.includes("/discount")) return "discount_changed";
  if (pathname.includes("/bulk-delete")) return "deleted";
  if (pathname.includes("/commit")) return "inventory_committed";
  if (pathname.includes("/release")) return "inventory_released";
  if (pathname.includes("/stock-in") || pathname.includes("/stock-out") || pathname.includes("/adjustments")) {
    return "inventory_adjusted";
  }
  if (method === "POST") return "created";
  if (method === "PATCH" || method === "PUT") return "updated";
  if (method === "DELETE") return "deleted";
  return "changed";
}

function unique(values: Array<string | null | undefined>): string[] {
  return Array.from(new Set(values.filter((value): value is string => Boolean(value))));
}

/**
 * Pulls record ids and audience hints from the successful response body.
 * Only ids are forwarded, never customer or financial fields.
 */
function targetsFromBody(
  module: string,
  body: unknown,
): Pick<DataChangeInput, "ids" | "userIds" | "branchIds" | "agentIds"> {
  const data =
    body && typeof body === "object" && "data" in body
      ? (body as { data?: unknown }).data
      : undefined;
  if (!data || typeof data !== "object") return {};

  const record =
    (data as Record<string, unknown>).booking ??
    (data as Record<string, unknown>).branchOrder ??
    (data as Record<string, unknown>).product ??
    (data as Record<string, unknown>).category ??
    (data as Record<string, unknown>).customer ??
    (data as Record<string, unknown>).supplier ??
    (data as Record<string, unknown>).agent ??
    (data as Record<string, unknown>).branch ??
    (data as Record<string, unknown>).user ??
    (data as Record<string, unknown>).transaction ??
    data;

  if (!record || typeof record !== "object") return {};
  const row = record as Record<string, unknown>;
  return {
    ids: unique([typeof row.id === "string" ? row.id : undefined]),
    userIds: unique([
      typeof row.assignedAdminId === "string" ? row.assignedAdminId : undefined,
    ]),
    branchIds: unique([typeof row.branchId === "string" ? row.branchId : undefined]),
    agentIds: unique([typeof row.agentId === "string" ? row.agentId : undefined]),
  };
}

/**
 * Emits a lightweight "data changed" event after an API mutation succeeds.
 * The response has already been produced by the service transaction, so
 * listeners never observe uncommitted state.
 */
export function realtimeEventsMiddleware(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  const originalJson = res.json.bind(res);
  let responseBody: unknown;

  // Capture the response payload without changing it; the event itself is
  // emitted from the "finish" handler so 204/streamed responses are covered
  // too and nothing is published before the request has completed.
  res.json = function realtimeJson(body: unknown) {
    responseBody = body;
    return originalJson(body);
  } as Response["json"];

  res.on("finish", () => {
    if (res.statusCode >= 400) return;
    try {
      const pathname = req.originalUrl.split("?")[0] ?? "";
      const module = moduleFromPath(pathname);
      const action = actionFor(req.method, pathname);
      const roles = module ? MODULE_ROLES[module] : undefined;
      if (
        module &&
        action &&
        roles &&
        !SKIPPED_MODULES.has(module) &&
        !pathname.includes("/location")
      ) {
        publishDataChange({
          entity: module,
          action,
          roles,
          ...targetsFromBody(module, responseBody),
        });
      }
    } catch (error) {
      // Realtime delivery must never break an API response.
      console.error("Failed to publish realtime event:", error);
    }
  });

  next();
}
