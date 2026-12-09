import { prisma } from "../../lib/prisma.js";
import { recordAudit } from "../audit-logs/audit-logs.service.js";
import { Errors } from "../../lib/app-error.js";
import { settingsDefaults, type GeneralSettings } from "./dto/index.js";
import type {
  AppearanceSettings,
  BookingSettings,
  InventorySettings,
  SystemSettings,
  TrackingSettings,
} from "./dto/index.js";

export type SettingsSnapshot = {
  general: GeneralSettings;
  booking: BookingSettings;
  inventory: InventorySettings;
  system: SystemSettings;
  tracking: TrackingSettings;
  appearance: AppearanceSettings;
  version: number;
  updatedAt: string | null;
  updatedBy: string | null;
};

const SECTION_SCHEMAS = {
  general: (v: unknown) => (require("./dto/index.js") as any).generalSettingsSchema.parse(v),
};

function mergeDefaults(raw: any): Omit<SettingsSnapshot, "version" | "updatedAt" | "updatedBy"> {
  return {
    general: { ...settingsDefaults.general, ...(raw?.general ?? {}) },
    booking: { ...settingsDefaults.booking, ...(raw?.booking ?? {}) },
    inventory: { ...settingsDefaults.inventory, ...(raw?.inventory ?? {}) },
    system: { ...settingsDefaults.system, ...(raw?.system ?? {}) },
    tracking: { ...settingsDefaults.tracking, ...(raw?.tracking ?? {}) },
    appearance: { ...settingsDefaults.appearance, ...(raw?.appearance ?? {}) },
  };
}

export async function getSettings(): Promise<SettingsSnapshot> {
  const row = await prisma.systemSetting.findUnique({ where: { id: "global" }, include: { updatedBy: { select: { name: true } } } });
  const merged = mergeDefaults(row);
  return {
    ...merged,
    version: row?.version ?? 1,
    updatedAt: row?.updatedAt?.toISOString() ?? null,
    updatedBy: row?.updatedBy?.name ?? null,
  };
}

export async function updateSection(
  section: "general" | "booking" | "inventory" | "system" | "tracking" | "appearance",
  values: unknown,
  version: number,
  actorId: string,
  actorName: string,
  meta?: { ip?: string; userAgent?: string; actorRole?: string },
): Promise<SettingsSnapshot> {
  // validate
  const mod = await import("./dto/index.js");
  const schemaMap: Record<string, any> = {
    general: mod.generalSettingsSchema,
    booking: mod.bookingSettingsSchema,
    inventory: mod.inventorySettingsSchema,
    system: mod.systemSettingsSchema,
    tracking: mod.trackingSettingsSchema,
    appearance: mod.appearanceSettingsSchema,
  };
  const schema = schemaMap[section];
  const parsed = schema.parse(values);

  const row = await prisma.$transaction(async (tx) => {
    const existing = await tx.systemSetting.findUnique({ where: { id: "global" } });
    if (existing && existing.version !== version) {
      throw Errors.conflict("Settings were modified by another user. Refresh and try again.");
    }

    const nextVersion = (existing?.version ?? 0) + 1;
    const data: any = {
      [section]: parsed,
      version: nextVersion,
      updatedById: actorId,
    };

    const updated = await tx.systemSetting.upsert({
      where: { id: "global" },
      create: { id: "global", ...data, version: 1 },
      update: data,
      include: { updatedBy: { select: { name: true } } },
    });

    await recordAudit(
      {
        actorId,
        actorName,
        actorRole: meta?.actorRole,
        action: "Update",
        module: "Settings",
        entityType: "SystemSetting",
        entityId: "global",
        description: `Updated ${section} settings`,
        previousValues: existing
          ? { [section]: (existing as Record<string, unknown>)[section] }
          : null,
        newValues: { [section]: parsed },
        ipAddress: meta?.ip,
        userAgent: meta?.userAgent,
        metadata: { section },
      },
      tx,
    );

    return updated;
  });

  const merged = mergeDefaults(row);
  return {
    ...merged,
    version: row.version,
    updatedAt: row.updatedAt.toISOString(),
    updatedBy: actorName,
  };
}

export async function getTrackingSettings(): Promise<TrackingSettings> {
  const s = await getSettings();
  return s.tracking;
}

export async function getBranding(): Promise<{
  logo: string | null;
  businessName: string;
}> {
  const row = await prisma.systemSetting.findUnique({
    where: { id: "global" },
    select: { general: true },
  });
  const general = (row?.general as Record<string, unknown> | null) ?? {};
  const logo = typeof general.logo === "string" && general.logo.trim() ? general.logo : null;
  const businessName =
    typeof general.businessName === "string" && general.businessName.trim()
      ? general.businessName
      : settingsDefaults.general.businessName;
  return { logo, businessName };
}

export async function getSystemInfo() {
  const start = Date.now();
  await prisma.$queryRaw`SELECT 1`;
  const dbLatencyMs = Date.now() - start;
  return {
    apiVersion: process.env.npm_package_version ?? "1.0.0",
    nodeVersion: process.version,
    environment: process.env.NODE_ENV ?? "development",
    uptimeSeconds: Math.round(process.uptime()),
    dbLatencyMs,
    timestamp: new Date().toISOString(),
  };
}