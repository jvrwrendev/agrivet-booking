import { AppError } from "../../lib/app-error.js";

const UPSTREAM = "https://psgc.cloud/api";
const CACHE_TTL_MS = 60 * 60 * 1000;
const REQUEST_TIMEOUT_MS = 10_000;

const cache = new Map<string, { data: unknown; at: number }>();

/**
 * Server-side proxy for the public PSGC address directory.
 *
 * Mobile clients often cannot reach psgc.cloud directly (captive networks,
 * emulator DNS, CORS on Expo web). The API server fetches and caches the data
 * so every client gets the same authoritative response through one origin.
 */
async function upstreamJson<T>(path: string): Promise<T> {
  const cached = cache.get(path);
  if (cached && Date.now() - cached.at < CACHE_TTL_MS) {
    return cached.data as T;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  let response: Response;
  try {
    response = await fetch(`${UPSTREAM}${path}`, { signal: controller.signal });
  } catch {
    throw new AppError(502, "Address directory is temporarily unavailable", {
      code: "PSGC_UNAVAILABLE",
    });
  } finally {
    clearTimeout(timeout);
  }

  if (!response.ok) {
    throw new AppError(502, "Address directory is temporarily unavailable", {
      code: "PSGC_UNAVAILABLE",
      details: { upstreamStatus: response.status },
    });
  }

  const data = (await response.json()) as T;
  cache.set(path, { data, at: Date.now() });
  return data;
}

export function getRegions() {
  return upstreamJson<unknown[]>("/regions");
}

export function getProvinces(regionCode: string) {
  return upstreamJson<unknown[]>(`/regions/${regionCode}/provinces`);
}

export function getCitiesInRegion(regionCode: string) {
  return upstreamJson<unknown[]>(`/regions/${regionCode}/cities`);
}

export function getCities(provinceCode: string) {
  return upstreamJson<unknown[]>(`/provinces/${provinceCode}/cities`);
}

export function getMunicipalities(provinceCode: string) {
  return upstreamJson<unknown[]>(`/provinces/${provinceCode}/municipalities`);
}

export async function getBarangays(cityCode: string) {
  try {
    return await upstreamJson<unknown[]>(`/cities/${cityCode}/barangays`);
  } catch {
    return upstreamJson<unknown[]>(`/municipalities/${cityCode}/barangays`);
  }
}
