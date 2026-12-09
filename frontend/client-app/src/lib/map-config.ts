/**
 * OpenStreetMap configuration.
 *
 * The defaults use the community OSM tile service and Nominatim geocoder.
 * Both are suitable for low-volume production use when responses are cached,
 * requests are throttled, and attribution is visible. Deployments with higher
 * traffic can point these at a commercial OSM tile/geocoding provider through
 * the EXPO_PUBLIC_* variables without changing application code.
 */
export const OSM_TILE_URL =
  process.env.EXPO_PUBLIC_OSM_TILE_URL?.trim() ||
  "https://tile.openstreetmap.org/{z}/{x}/{y}.png";

export const OSM_ATTRIBUTION =
  process.env.EXPO_PUBLIC_OSM_ATTRIBUTION?.trim() ||
  "© OpenStreetMap contributors";

export const NOMINATIM_BASE_URL =
  process.env.EXPO_PUBLIC_NOMINATIM_URL?.trim().replace(/\/+$/, "") ||
  "https://nominatim.openstreetmap.org";

export const NOMINATIM_EMAIL =
  process.env.EXPO_PUBLIC_NOMINATIM_EMAIL?.trim() || "";

/** Generic Mindanao center used until the device or an existing pin is known. */
export const DEFAULT_MAP_CENTER = {
  latitude: 7.8,
  longitude: 125.0,
};
