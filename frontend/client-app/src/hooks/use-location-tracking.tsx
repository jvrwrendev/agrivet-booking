import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { AppState } from "react-native";
import * as Location from "expo-location";
import * as TaskManager from "expo-task-manager";
import { useAuth } from "./use-auth";
import {
  updateMyAgentLocation,
  updateMyTrackingState,
} from "@/services/location.service";

const BACKGROUND_TASK = "agrivet-agent-location-task";
const MIN_SEND_MS = 12_000;
const RETRY_MS = 20_000;

type GeoLabelCache = {
  latitude: number;
  longitude: number;
  label: string;
  at: number;
};

/**
 * Last reverse-geocoded place, shared by the foreground watcher and the
 * background task so repeated fixes in the same area reuse the same label.
 */
let geoLabelCache: GeoLabelCache | null = null;
let geocodeInFlight = false;

type TrackingStatus =
  | "idle"
  | "requesting_permission"
  | "tracking"
  | "denied"
  | "gps_unavailable"
  | "error"
  | "stopped";

interface LocationTrackingContextValue {
  status: TrackingStatus;
  lastSentAt: string | null;
  error: string | null;
  permissionGranted: boolean;
  /** Most recent device fix, including the reverse-geocoded place when available. */
  currentLocation: TrackedLocation | null;
  startTracking: () => Promise<void>;
  stopTracking: () => Promise<void>;
}

type PendingLocation = {
  latitude: number;
  longitude: number;
  accuracy: number | null;
  speed: number | null;
  heading: number | null;
  locationLabel?: string | null;
  recordedAt: string;
};

export interface TrackedLocation {
  latitude: number;
  longitude: number;
  accuracy: number | null;
  locationLabel: string | null;
  recordedAt: string;
}

const LocationTrackingContext =
  createContext<LocationTrackingContextValue | null>(null);

type TaskData = { locations?: Location.LocationObject[] };
try {
  TaskManager.defineTask(BACKGROUND_TASK, async ({ data, error }) => {
    if (error) return;
    const locations = (data as TaskData | undefined)?.locations;
    const latest = locations?.[locations.length - 1];
    if (!latest) return;
    try {
      const nonNeg = (v: number | null | undefined) =>
        v !== null && v !== undefined && Number.isFinite(v) && v >= 0 ? v : null;
      const latitude = latest.coords.latitude;
      const longitude = latest.coords.longitude;
      const cachedLabel =
        geoLabelCache &&
        haversineMeters(
          geoLabelCache.latitude,
          geoLabelCache.longitude,
          latitude,
          longitude,
        ) < LABEL_DISTANCE_M
          ? geoLabelCache.label
          : null;
      await updateMyAgentLocation({
        latitude,
        longitude,
        accuracy: nonNeg(latest.coords.accuracy),
        speed: nonNeg(latest.coords.speed),
        heading: nonNeg(latest.coords.heading),
        locationLabel: cachedLabel,
        recordedAt: new Date(latest.timestamp).toISOString(),
        gpsAvailable: true,
        isTracking: true,
      });
    } catch {
      // best effort; foreground/watch will retry on next update
    }
  });
} catch {
  // Task definition can fail in unsupported runtimes; foreground tracking still works.
}

function numOrNull(value: number | null | undefined): number | null {
  if (value === null || value === undefined) return null;
  return Number.isFinite(value) && value >= 0 ? value : null;
}

function toPending(loc: Location.LocationObject): PendingLocation {
  return {
    latitude: loc.coords.latitude,
    longitude: loc.coords.longitude,
    accuracy: numOrNull(loc.coords.accuracy),
    speed: numOrNull(loc.coords.speed),
    heading: numOrNull(loc.coords.heading),
    recordedAt: new Date(loc.timestamp).toISOString(),
  };
}

const LABEL_REFRESH_MS = 60_000;
const LABEL_DISTANCE_M = 150;

function haversineMeters(
  aLat: number,
  aLng: number,
  bLat: number,
  bLng: number,
): number {
  const toRad = (value: number) => (value * Math.PI) / 180;
  const earthRadius = 6_371_000;
  const dLat = toRad(bLat - aLat);
  const dLng = toRad(bLng - aLng);
  const lat1 = toRad(aLat);
  const lat2 = toRad(bLat);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * earthRadius * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Builds a compact address in barangay → city → province order. */
function formatGeocodedAddress(
  address: Location.LocationGeocodedAddress | undefined,
): string | null {
  if (!address) return null;

  const clean = (value: string | null | undefined): string | null => {
    const trimmed = value?.trim();
    if (!trimmed) return null;
    // Ignore generic/placeholder values that are not useful to show.
    if (/^(null|undefined|unknown)$/i.test(trimmed)) return null;
    return trimmed;
  };

  const dedupe = (parts: (string | null)[]): string[] => {
    const unique: string[] = [];
    for (const part of parts) {
      if (!part) continue;
      const lower = part.toLowerCase();
      const duplicate = unique.some((seen) => {
        const seenLower = seen.toLowerCase();
        return (
          seenLower === lower ||
          seenLower.includes(lower) ||
          lower.includes(seenLower)
        );
      });
      if (!duplicate) unique.push(part);
    }
    return unique;
  };

  // Expo field mapping varies by platform/geocoder:
  // - district can contain barangay/district
  // - city is usually city/municipality
  // - subregion is often province (PH), region is often admin region ("Region X")
  const barangay =
    clean(address.district) ?? clean(address.name) ?? clean(address.streetNumber);
  const city = clean(address.city) ?? clean(address.subregion);

  const regionValue = clean(address.region);
  const subregionValue = clean(address.subregion);
  const looksLikeAdminRegion = (value: string | null): boolean =>
    Boolean(value && /^region\b/i.test(value.trim()));
  const province =
    (subregionValue && !looksLikeAdminRegion(subregionValue)
      ? subregionValue
      : null) ??
    (regionValue && !looksLikeAdminRegion(regionValue) ? regionValue : null) ??
    subregionValue ??
    regionValue;

  const country = clean(address.country);

  // Preferred: "Poblacion, Valencia City, Bukidnon"
  const administrative = dedupe([barangay, city, province]);
  if (administrative.length >= 2) {
    return administrative.slice(0, 3).join(", ").slice(0, 255);
  }

  // Fallback when admin fields are missing: use place/street names.
  const fallback = dedupe([
    clean(address.name),
    clean(address.street),
    clean(address.district),
    clean(address.city),
    clean(address.subregion),
    clean(address.region),
    country === "Philippines" ? null : country,
  ]);
  return fallback.length > 0
    ? fallback.slice(0, 3).join(", ").slice(0, 255)
    : null;
}

/** Reuses the last geocoded label only when the fix is still in the same area. */
function cachedLabelNear(latitude: number, longitude: number): string | null {
  const cached = geoLabelCache;
  if (!cached) return null;
  return haversineMeters(
    cached.latitude,
    cached.longitude,
    latitude,
    longitude,
  ) < LABEL_DISTANCE_M
    ? cached.label
    : null;
}

export function LocationTrackingProvider({ children }: { children: React.ReactNode }) {
  const { user, isAuthenticated } = useAuth();
  const [status, setStatus] = useState<TrackingStatus>("idle");
  const [lastSentAt, setLastSentAt] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [permissionGranted, setPermissionGranted] = useState(false);
  const [currentLocation, setCurrentLocation] = useState<TrackedLocation | null>(
    null,
  );

  const watchRef = useRef<Location.LocationSubscription | null>(null);
  const lastSentRef = useRef(0);
  const startingRef = useRef(false);
  const pendingRef = useRef<PendingLocation | null>(null);
  const sendingRef = useRef(false);

  const canTrack = isAuthenticated && user?.role === "AGENT" && Boolean(user?.emailVerified);

  const flushPending = useCallback(async (force = false) => {
    if (!canTrack || sendingRef.current) return;
    const pending = pendingRef.current;
    if (!pending) return;
    const now = Date.now();
    if (!force && now - lastSentRef.current < MIN_SEND_MS) return;

    sendingRef.current = true;
    try {
      await updateMyAgentLocation({
        ...pending,
        gpsAvailable: true,
        isTracking: true,
      });
      lastSentRef.current = Date.now();
      setLastSentAt(new Date().toISOString());
      setError(null);
      setStatus("tracking");
      pendingRef.current = null;
      if (__DEV__) console.log("[location] sent", pending.latitude, pending.longitude);
    } catch (e) {
      const message = e instanceof Error ? e.message : "Failed to send location";
      setError(message);
      if (__DEV__) console.warn("[location] send failed", message);
    } finally {
      sendingRef.current = false;
    }
  }, [canTrack]);

  const resolveLocationLabel = useCallback(
    async (latitude: number, longitude: number): Promise<string | null> => {
      const cached = geoLabelCache;
      const now = Date.now();
      if (
        cached &&
        now - cached.at < LABEL_REFRESH_MS &&
        haversineMeters(
          cached.latitude,
          cached.longitude,
          latitude,
          longitude,
        ) < LABEL_DISTANCE_M
      ) {
        return cached.label;
      }

      if (geocodeInFlight) return cachedLabelNear(latitude, longitude);

      geocodeInFlight = true;
      try {
        const results = await Location.reverseGeocodeAsync({ latitude, longitude });
        const label = formatGeocodedAddress(results[0]);
        if (label) {
          geoLabelCache = { latitude, longitude, label, at: Date.now() };
          return label;
        }
      } catch {
        // Reverse geocoding needs connectivity; raw coordinates still sync.
      } finally {
        geocodeInFlight = false;
      }
      return cachedLabelNear(latitude, longitude);
    },
    [],
  );

  const queueLocation = useCallback(
    (loc: Location.LocationObject, force = false) => {
      const pending = toPending(loc);
      const label = cachedLabelNear(pending.latitude, pending.longitude);

      pending.locationLabel = label;
      pendingRef.current = pending;
      setCurrentLocation({
        latitude: pending.latitude,
        longitude: pending.longitude,
        accuracy: pending.accuracy,
        locationLabel: label,
        recordedAt: pending.recordedAt,
      });

      void resolveLocationLabel(pending.latitude, pending.longitude).then(
        (resolved) => {
          if (!resolved) return;
          setCurrentLocation((prev) =>
            prev &&
            prev.latitude === pending.latitude &&
            prev.longitude === pending.longitude
              ? { ...prev, locationLabel: resolved }
              : prev,
          );
          if (
            pendingRef.current &&
            pendingRef.current.latitude === pending.latitude &&
            pendingRef.current.longitude === pending.longitude
          ) {
            pendingRef.current.locationLabel = resolved;
          }
        },
      );

      void flushPending(force);
    },
    [flushPending, resolveLocationLabel],
  );

  const stopTracking = useCallback(async () => {
    startingRef.current = false;
    if (watchRef.current) {
      watchRef.current.remove();
      watchRef.current = null;
    }
    try {
      const started = await Location.hasStartedLocationUpdatesAsync(BACKGROUND_TASK);
      if (started) await Location.stopLocationUpdatesAsync(BACKGROUND_TASK);
    } catch {
      // ignore
    }
    if (user?.role === "AGENT" && isAuthenticated) {
      try {
        await updateMyTrackingState({ isTracking: false });
      } catch {
        // ignore - session may be gone during logout
      }
    }
    setStatus("stopped");
    setCurrentLocation(null);
  }, [isAuthenticated, user?.role]);

  const startTracking = useCallback(async () => {
    if (!canTrack || startingRef.current) return;
    startingRef.current = true;
    setError(null);
    setStatus("requesting_permission");

    try {
      const servicesEnabled = await Location.hasServicesEnabledAsync();
      if (!servicesEnabled) {
        setStatus("gps_unavailable");
        setError("Location services are disabled. Enable GPS to start tracking.");
        await updateMyTrackingState({ isTracking: false, gpsAvailable: false }).catch(() => undefined);
        return;
      }

      const fg = await Location.requestForegroundPermissionsAsync();
      if (fg.status !== "granted") {
        setPermissionGranted(false);
        setStatus("denied");
        setError("Location permission was denied.");
        await updateMyTrackingState({ isTracking: false, gpsAvailable: false }).catch(() => undefined);
        return;
      }

      setPermissionGranted(true);
      const bg = await Location.requestBackgroundPermissionsAsync().catch(() => null);

      const current = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      queueLocation(current, true);

      if (watchRef.current) {
        watchRef.current.remove();
        watchRef.current = null;
      }

      watchRef.current = await Location.watchPositionAsync(
        {
          accuracy: Location.Accuracy.Balanced,
          timeInterval: 12_000,
          distanceInterval: 15,
        },
        (loc) => {
          queueLocation(loc);
        },
      );

      if (bg?.status === "granted") {
        try {
          const started = await Location.hasStartedLocationUpdatesAsync(BACKGROUND_TASK);
          if (!started) {
            await Location.startLocationUpdatesAsync(BACKGROUND_TASK, {
              accuracy: Location.Accuracy.Balanced,
              timeInterval: 15_000,
              distanceInterval: 20,
              pausesUpdatesAutomatically: true,
              showsBackgroundLocationIndicator: true,
              foregroundService: {
                notificationTitle: "Agrivet location tracking active",
                notificationBody: "Your location is being shared during your active work session.",
              },
            });
          }
        } catch (e) {
          if (__DEV__) console.warn("[location] background task unavailable", e);
        }
      }

      setStatus("tracking");
    } catch (e) {
      setStatus("error");
      setError(e instanceof Error ? e.message : "Unable to start location tracking.");
      if (__DEV__) console.warn("[location] start failed", e);
    } finally {
      startingRef.current = false;
    }
  }, [canTrack, queueLocation]);

  useEffect(() => {
    if (canTrack) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- tracking status is surfaced immediately while permissions resolve
      void startTracking();
    } else {
      void stopTracking();
    }
    return () => {
      if (watchRef.current) {
        watchRef.current.remove();
        watchRef.current = null;
      }
    };
  }, [canTrack, startTracking, stopTracking]);

  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active" && canTrack) {
        void flushPending(true);
        if (status !== "tracking" && status !== "requesting_permission") {
          void startTracking();
        }
      }
    });
    return () => sub.remove();
  }, [canTrack, flushPending, startTracking, status]);

  useEffect(() => {
    if (!canTrack) return;
    const timer = setInterval(() => {
      void flushPending(false);
    }, RETRY_MS);
    return () => clearInterval(timer);
  }, [canTrack, flushPending]);

  const value = useMemo<LocationTrackingContextValue>(
    () => ({
      status,
      lastSentAt,
      error,
      permissionGranted,
      currentLocation,
      startTracking,
      stopTracking,
    }),
    [
      status,
      lastSentAt,
      error,
      permissionGranted,
      currentLocation,
      startTracking,
      stopTracking,
    ],
  );

  return <LocationTrackingContext.Provider value={value}>{children}</LocationTrackingContext.Provider>;
}

export function useLocationTracking() {
  const ctx = useContext(LocationTrackingContext);
  if (!ctx) throw new Error("useLocationTracking must be used within LocationTrackingProvider");
  return ctx;
}
