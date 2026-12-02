import type { Request, Response, NextFunction } from "express";
import { getSettings } from "../modules/settings/settings.service.js";

let cached: { value: boolean; at: number } | null = null;

async function maintenanceMode(): Promise<boolean> {
  if (cached && Date.now() - cached.at < 5_000) return cached.value;
  try {
    const s = await getSettings();
    cached = { value: s.system.maintenanceMode, at: Date.now() };
    return cached.value;
  } catch {
    return false;
  }
}

export async function maintenanceMiddleware(req: Request, res: Response, next: NextFunction) {
  const method = req.method.toUpperCase();
  if (!["POST", "PUT", "PATCH", "DELETE"].includes(method)) return next();
  // Allow auth endpoints and settings disable path.
  if (req.path.startsWith("/api/v1/auth/login") || req.path.startsWith("/api/v1/auth/logout")) return next();
  if (req.path.startsWith("/api/v1/settings")) {
    const role = (req as any).user?.role;
    if (role === "SUPER_ADMIN") return next();
  }
  const on = await maintenanceMode();
  if (on) {
    return res.status(503).json({
      success: false,
      error: { code: "MAINTENANCE_MODE", message: "The system is currently in maintenance mode. Please try again later." },
    });
  }
  next();
}