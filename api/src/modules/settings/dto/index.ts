import { z } from "zod";

export const generalSettingsSchema = z.object({
  businessName: z.string().trim().min(1).max(160).default("Agrivet Supply Co."),
  contactNumber: z.string().trim().max(40).default(""),
  email: z.string().trim().email().max(255).default("support@agrivet.ph"),
  address: z.string().trim().max(500).default(""),
  currency: z.enum(["PHP"]).default("PHP"),
  timezone: z.string().trim().min(1).max(80).default("Asia/Manila"),
  logo: z.string().max(2_000_000).nullable().optional(),
});

export const bookingSettingsSchema = z.object({
  autoConfirm: z.boolean().default(false),
  allowCancellation: z.boolean().default(true),
  cancellationWindowHours: z.number().int().min(0).max(8760).default(24),
  requireDeposit: z.boolean().default(false),
  depositPercent: z.number().min(0).max(100).default(20),
});

export const inventorySettingsSchema = z.object({
  lowStockThreshold: z.number().int().min(0).max(1_000_000).default(25),
  enableReservations: z.boolean().default(true),
  autoReorder: z.boolean().default(false),
  // Inter-branch transfers are not supported under the current global
  // inventory model (one stock row per product). Kept for compatibility but
  // the frontend disables the control and explains why.
  enableTransfers: z.boolean().default(false),
});

export const systemSettingsSchema = z.object({
  enableNotifications: z.boolean().default(true),
  enableEmails: z.boolean().default(true),
  maintenanceMode: z.boolean().default(false),
  debugMode: z.boolean().default(false),
});

export const trackingSettingsSchema = z.object({
  onlineThresholdSeconds: z.number().int().min(10).max(3600).default(45),
  inactiveThresholdMinutes: z.number().int().min(1).max(1440).default(5),
  futureToleranceMinutes: z.number().int().min(1).max(60).default(5),
  duplicateSuppressionSeconds: z.number().int().min(1).max(300).default(10),
  updateRateLimitPerMinute: z.number().int().min(1).max(300).default(30),
  historyDefaultLimit: z.number().int().min(1).max(500).default(100),
  historyMaxLimit: z.number().int().min(1).max(2000).default(500),
});

export const appearanceSettingsSchema = z.object({
  theme: z.enum(["light", "dark", "system"]).default("light"),
  sidebarCollapsed: z.boolean().default(false),
  compactMode: z.boolean().default(false),
});

export const settingsSectionSchema = z.enum([
  "general",
  "booking",
  "inventory",
  "system",
  "tracking",
  "appearance",
]);

export const updateSettingsSectionSchema = z.object({
  section: settingsSectionSchema,
  values: z.unknown(),
  version: z.number().int().min(1),
});

export type GeneralSettings = z.infer<typeof generalSettingsSchema>;
export type BookingSettings = z.infer<typeof bookingSettingsSchema>;
export type InventorySettings = z.infer<typeof inventorySettingsSchema>;
export type SystemSettings = z.infer<typeof systemSettingsSchema>;
export type TrackingSettings = z.infer<typeof trackingSettingsSchema>;
export type AppearanceSettings = z.infer<typeof appearanceSettingsSchema>;

export const settingsDefaults = {
  general: generalSettingsSchema.parse({}),
  booking: bookingSettingsSchema.parse({}),
  inventory: inventorySettingsSchema.parse({}),
  system: systemSettingsSchema.parse({}),
  tracking: trackingSettingsSchema.parse({}),
  appearance: appearanceSettingsSchema.parse({}),
};

// Export schema objects as DTOs
export const generalSettingsDto = generalSettingsSchema;
export const bookingSettingsDto = bookingSettingsSchema;
export const inventorySettingsDto = inventorySettingsSchema;
export const systemSettingsDto = systemSettingsSchema;
export const trackingSettingsDto = trackingSettingsSchema;
export const appearanceSettingsDto = appearanceSettingsSchema;
export const settingsSectionDto = settingsSectionSchema;