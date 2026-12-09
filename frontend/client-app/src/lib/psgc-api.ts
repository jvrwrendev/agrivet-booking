import { getApiBaseUrl, getBearerToken } from "@/lib/api-client";

export interface PSGCRegion {
  code: string;
  name: string;
}

export interface PSGCProvince {
  code: string;
  name: string;
}

export interface PSGCCityOrMunicipality {
  code: string;
  name: string;
  type?: string;
}

export interface PSGCBarangay {
  code: string;
  name: string;
}

// Routed through the Agrivet API so devices do not need direct access to
// psgc.cloud (and Expo web avoids cross-origin restrictions).
const BASE = `${getApiBaseUrl()}/psgc`;

const cache = new Map<string, { data: unknown; ts: number }>();
const CACHE_TTL = 1000 * 60 * 60;

interface ApiEnvelope<T> {
  success: boolean;
  data: T;
}

/**
 * The Agrivet API wraps every response as `{ success, data }` while the raw
 * PSGC service returns bare arrays. Unwrap the envelope so callers always get
 * the list itself.
 */
function unwrap<T>(payload: T | ApiEnvelope<T>): T {
  if (
    payload !== null &&
    typeof payload === "object" &&
    "success" in payload &&
    "data" in payload
  ) {
    return (payload as ApiEnvelope<T>).data;
  }
  return payload as T;
}

async function fetchJson<T>(url: string): Promise<T> {
  const cached = cache.get(url);
  if (cached && Date.now() - cached.ts < CACHE_TTL) {
    return cached.data as T;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10_000);
  let response: Response;
  try {
    const token = getBearerToken();
    response = await fetch(url, {
      signal: controller.signal,
      credentials: "include",
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    });
  } catch (error) {
    throw new Error(
      `PSGC API request failed for ${url}: ${
        error instanceof Error ? error.message : "network error"
      }`
    );
  } finally {
    clearTimeout(timeout);
  }
  if (!response.ok) {
    throw new Error(`PSGC API error ${response.status} for ${url}`);
  }

  const payload = (await response.json()) as T | ApiEnvelope<T>;
  const data = unwrap(payload);
  cache.set(url, { data, ts: Date.now() });
  return data;
}

export async function fetchRegions(): Promise<PSGCRegion[]> {
  return fetchJson<PSGCRegion[]>(`${BASE}/regions`);
}

export async function fetchProvinces(
  regionCode: string,
): Promise<PSGCProvince[]> {
  return fetchJson<PSGCProvince[]>(
    `${BASE}/regions/${regionCode}/provinces`,
  );
}

export async function fetchCitiesInRegion(
  regionCode: string,
): Promise<PSGCCityOrMunicipality[]> {
  return fetchJson<PSGCCityOrMunicipality[]>(
    `${BASE}/regions/${regionCode}/cities`,
  );
}

export async function fetchCities(
  provinceCode: string,
): Promise<PSGCCityOrMunicipality[]> {
  return fetchJson<PSGCCityOrMunicipality[]>(
    `${BASE}/provinces/${provinceCode}/cities`,
  );
}

export async function fetchMunicipalities(
  provinceCode: string,
): Promise<PSGCCityOrMunicipality[]> {
  return fetchJson<PSGCCityOrMunicipality[]>(
    `${BASE}/provinces/${provinceCode}/municipalities`,
  );
}

export async function fetchBarangays(
  cityOrMunicipalityCode: string,
): Promise<PSGCBarangay[]> {
  try {
    return await fetchJson<PSGCBarangay[]>(
      `${BASE}/cities/${cityOrMunicipalityCode}/barangays`,
    );
  } catch {
    return await fetchJson<PSGCBarangay[]>(
      `${BASE}/municipalities/${cityOrMunicipalityCode}/barangays`,
    );
  }
}

export const MINDANAO_REGION_CODES = new Set([
  "0900000000",
  "1000000000",
  "1100000000",
  "1200000000",
  "1600000000",
  "1900000000",
]);

/**
 * Authoritative PSGC region list for Mindanao, bundled as a fallback so the
 * address picker still works when the external PSGC service is unreachable
 * from a device. Codes and names mirror psgc.cloud.
 */
export const MINDANAO_REGIONS: PSGCRegion[] = [
  { code: "0900000000", name: "Region IX (Zamboanga Peninsula)" },
  { code: "1000000000", name: "Region X (Northern Mindanao)" },
  { code: "1100000000", name: "Region XI (Davao Region)" },
  { code: "1200000000", name: "Region XII (SOCCSKSARGEN)" },
  { code: "1600000000", name: "Region XIII (Caraga)" },
  {
    code: "1900000000",
    name: "Bangsamoro Autonomous Region In Muslim Mindanao (BARMM)",
  },
];

export function isMindanaoRegion(
  region: { code?: string; name?: string },
): boolean {
  const code = region.code?.trim();
  if (code) return MINDANAO_REGION_CODES.has(code);

  const name = region.name?.toLowerCase() ?? "";
  return [
    "mindanao",
    "zamboanga peninsula",
    "davao region",
    "soccsksargen",
    "caraga",
    "bangsamoro",
    "barrm",
  ].some((hint) => name.includes(hint));
}
