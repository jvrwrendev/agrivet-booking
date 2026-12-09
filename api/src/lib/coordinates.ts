import { z } from "zod";

/**
 * Coordinates are optional for manually typed addresses. When a map pin is
 * used, both values must be supplied together and stay inside valid WGS84
 * ranges. `null` is accepted on update endpoints so a user can clear a pin and
 * fall back to manual address entry.
 */
export const latitudeDto = z
  .number()
  .finite("Latitude must be a finite number")
  .min(-90, "Latitude must be between -90 and 90")
  .max(90, "Latitude must be between -90 and 90");

export const longitudeDto = z
  .number()
  .finite("Longitude must be a finite number")
  .min(-180, "Longitude must be between -180 and 180")
  .max(180, "Longitude must be between -180 and 180");

export interface CoordinatePair {
  latitude?: number | null;
  longitude?: number | null;
}

export function refineCoordinatePair(
  data: CoordinatePair,
  ctx: z.RefinementCtx,
): void {
  const hasLatitude = data.latitude !== undefined;
  const hasLongitude = data.longitude !== undefined;
  if (!hasLatitude && !hasLongitude) return;

  if (hasLatitude !== hasLongitude) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: [hasLatitude ? "longitude" : "latitude"],
      message: "Latitude and longitude must be provided together",
    });
    return;
  }

  const latitudeCleared = data.latitude === null;
  const longitudeCleared = data.longitude === null;
  if (latitudeCleared !== longitudeCleared) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["latitude"],
      message: "Latitude and longitude must both be set or both be cleared",
    });
  }
}
