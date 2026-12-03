import { Router } from "express";
import type { AuthenticatedRequest } from "../auth/auth.types.js";
import { requireRole } from "../../middleware/role.middleware.js";
import { validateBody } from "../../middleware/validation.middleware.js";
import {
  getBrandingController,
  getSettingsController,
  getSystemInfoController,
  updateSettingsController,
} from "./settings.controller.js";
import { settingsSectionDto, updateSettingsSectionSchema } from "./dto/index.js";

export const settingsRouter = Router();

// Public branding (logo/business name) for login/sidebar.
settingsRouter.get("/branding", getBrandingController);

// All settings readable by admins; system/tracking/appearance writes restricted to super admin.
settingsRouter.use(requireRole("ADMIN"));

settingsRouter.get("/", getSettingsController);
settingsRouter.get("/system-info", requireRole("SUPER_ADMIN"), getSystemInfoController);

settingsRouter.patch(
  "/",
  validateBody(updateSettingsSectionSchema),
  (req, res, next) => {
    const section = (req.body as { section: string }).section;
    if (["system", "tracking", "appearance"].includes(section)) {
      const user = (req as AuthenticatedRequest).user;
      if (user?.role !== "SUPER_ADMIN") {
        return res.status(403).json({ success: false, error: { code: "FORBIDDEN", message: "Super admin required" } });
      }
    }
    next();
  },
  updateSettingsController,
);