import { asyncHandler } from "../../lib/async-handler.js";
import { sendSuccess } from "../../lib/api-response.js";
import type { AuthenticatedRequest } from "../auth/auth.types.js";
import * as settingsService from "./settings.service.js";

export const getSettingsController = asyncHandler(async (req: AuthenticatedRequest, res) => {
  const settings = await settingsService.getSettings();
  return sendSuccess(res, { settings });
});

export const getSystemInfoController = asyncHandler(async (_req: AuthenticatedRequest, res) => {
  const info = await settingsService.getSystemInfo();
  return sendSuccess(res, { system: info });
});

export const getBrandingController = asyncHandler(async (_req, res) => {
  const branding = await settingsService.getBranding();
  return sendSuccess(res, { branding });
});

export const updateSettingsController = asyncHandler(async (req: AuthenticatedRequest, res) => {
  const { section, values, version } = req.body as {
    section: "general" | "booking" | "inventory" | "system" | "tracking" | "appearance";
    values: unknown;
    version: number;
  };
  const meta = {
    ip: req.ip,
    userAgent: req.headers["user-agent"],
    actorRole: req.user.role,
  };
  const settings = await settingsService.updateSection(
    section,
    values,
    version,
    req.user.id,
    req.user.name,
    meta,
  );
  return sendSuccess(res, { settings });
});