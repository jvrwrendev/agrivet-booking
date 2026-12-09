import AsyncStorage from "@react-native-async-storage/async-storage";
import { NOMINATIM_BASE_URL, NOMINATIM_EMAIL } from "@/lib/map-config";

export interface NominatimAddress {
  house_number?: string;
  road?: string;
  pedestrian?: string;
  footway?: string;
  neighbourhood?: string;
  suburb?: string;
  quarter?: string;
  hamlet?: string;
  village?: string;
  town?: string;
  city?: string;
  municipality?: string;
  city_district?: string;
  county?: string;
  state_district?: string;
  province?: string;
  state?: string;
  region?: string;
  postcode?: string;
  country?: string;
  country_code?: string;
}

export interface GeocodePlace {
  displayName: string;
  latitude: number;
  longitude: number;
  address: NominatimAddress;
}

export type GeocodingErrorCode =
  | "network"
  | "rate-limited"
  | "not-found"
  | "invalid-response";

export class GeocodingError extends Error {
  readonly code: GeocodingErrorCode;

  constructor(code: GeocodingErrorCode, message: string) {
    super(message);
    this.name = "GeocodingError";
    this.code = code;
  }
}

interface SearchItem {
  lat: string;
  lon: string;
  display_name: string;
  address?: NominatimAddress;
}

interface ReverseItem {
  lat: string;
  lon: string;
  display_name: string;
  address?: NominatimAddress;
  error?: string;
}

const CACHE_PREFIX = "agrivet:geocode:v1:";
const CACHE_TTL_MS = 1000 * 60 * 60 * 24 * 7;
const MIN_REQUEST_INTERVAL_MS = 1100;
const REQUEST_TIMEOUT_MS = 12_000;

const memoryCache = new Map<string, { data: unknown; ts: number }>();
let requestQueue: Promise<void> = Promise.resolve();
let lastRequestAt = 0;

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Serialize requests to honour Nominatim's one-request-per-second policy. */
function schedule<T>(task: () => Promise<T>): Promise<T> {
  const run = requestQueue.then(async () => {
    const wait = Math.max(
      0,
      MIN_REQUEST_INTERVAL_MS - (Date.now() - lastRequestAt)
    );
    if (wait > 0) await delay(wait);
    try {
      return await task();
    } finally {
      lastRequestAt = Date.now();
    }
  });
  requestQueue = run.then(
    () => undefined,
    () => undefined
  );
  return run;
}

async function readCache<T>(key: string): Promise<T | null> {
  const cached = memoryCache.get(key);
  if (cached && Date.now() - cached.ts < CACHE_TTL_MS) {
    return cached.data as T;
  }

  try {
    const stored = await AsyncStorage.getItem(CACHE_PREFIX + key);
    if (!stored) return null;
    const parsed = JSON.parse(stored) as { data: T; ts: number };
    if (!parsed?.ts || Date.now() - parsed.ts >= CACHE_TTL_MS) return null;
    memoryCache.set(key, parsed);
    return parsed.data;
  } catch {
    return null;
  }
}

async function writeCache<T>(key: string, data: T): Promise<void> {
  const entry = { data, ts: Date.now() };
  memoryCache.set(key, entry);
  try {
    await AsyncStorage.setItem(CACHE_PREFIX + key, JSON.stringify(entry));
  } catch {
    // Caching is an optimization; a storage failure must not break search.
  }
}

function buildUrl(path: string, params: Record<string, string>): string {
  if (NOMINATIM_EMAIL) params.email = NOMINATIM_EMAIL;
  const query = Object.entries(params)
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(value)}`)
    .join("&");
  return `${NOMINATIM_BASE_URL}${path}?${query}`;
}

async function nominatimFetch<T>(
  path: string,
  params: Record<string, string>
): Promise<T> {
  return schedule(async () => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    let response: Response;
    try {
      response = await fetch(buildUrl(path, params), {
        signal: controller.signal,
        headers: {
          Accept: "application/json",
          "Accept-Language": "en",
          // Nominatim's usage policy requires an identifying User-Agent.
          "User-Agent": "AgrivetMobile/1.0 (https://agrivet.ph)",
        },
      });
    } catch {
      throw new GeocodingError(
        "network",
        "Could not reach the location service. Check your connection and try again."
      );
    } finally {
      clearTimeout(timeout);
    }

    if (response.status === 429) {
      throw new GeocodingError(
        "rate-limited",
        "The location service is busy. Please wait a moment and try again."
      );
    }
    if (!response.ok) {
      throw new GeocodingError(
        "network",
        `The location service returned an error (${response.status}).`
      );
    }

    try {
      return (await response.json()) as T;
    } catch {
      throw new GeocodingError(
        "invalid-response",
        "The location service returned an unreadable response."
      );
    }
  });
}

export async function searchPlaces(query: string): Promise<GeocodePlace[]> {
  const normalized = query.trim();
  if (!normalized) return [];

  const cacheKey = `search:${normalized.toLowerCase()}`;
  const cached = await readCache<GeocodePlace[]>(cacheKey);
  if (cached) return cached;

  const items = await nominatimFetch<SearchItem[]>("/search", {
    q: normalized,
    format: "jsonv2",
    addressdetails: "1",
    limit: "6",
    countrycodes: "ph",
  });

  const places = (Array.isArray(items) ? items : [])
    .map((item) => ({
      displayName: item.display_name,
      latitude: Number(item.lat),
      longitude: Number(item.lon),
      address: item.address ?? {},
    }))
    .filter(
      (item) =>
        Number.isFinite(item.latitude) && Number.isFinite(item.longitude)
    );

  await writeCache(cacheKey, places);
  return places;
}

export async function reverseGeocode(
  latitude: number,
  longitude: number
): Promise<GeocodePlace> {
  const cacheKey = `reverse:${latitude.toFixed(5)}:${longitude.toFixed(5)}`;
  const cached = await readCache<GeocodePlace>(cacheKey);
  if (cached) return cached;

  const item = await nominatimFetch<ReverseItem>("/reverse", {
    lat: String(latitude),
    lon: String(longitude),
    format: "jsonv2",
    addressdetails: "1",
    zoom: "18",
  });

  if (item?.error || !item?.display_name) {
    throw new GeocodingError(
      "not-found",
      "No address was found for this pin. Move the map or enter the address manually."
    );
  }

  const place: GeocodePlace = {
    displayName: item.display_name,
    latitude: Number(item.lat),
    longitude: Number(item.lon),
    address: item.address ?? {},
  };
  await writeCache(cacheKey, place);
  return place;
}
