import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import { agentLocationService } from "../services/agentLocationService";
import type { AgentLocation, LocationService } from "../types";

interface AgentLocationsContextValue {
  locations: AgentLocation[];
  loading: boolean;
  error: string | null;
  /** False when live updates are paused by the user. */
  isLive: boolean;
  setIsLive: (live: boolean) => void;
  getLocation: (agentId: string) => AgentLocation | undefined;
  /** ISO timestamp of the most recent feed emission. */
  lastSyncedAt: string | null;
  /** Re-runs the snapshot fetch after a failure. */
  reload: () => void;
}

const AgentLocationsContext =
  createContext<AgentLocationsContextValue | null>(null);

/**
 * Owns the live location feed lifecycle. Data comes from the API (snapshot +
 * realtime socket updates) and reflects the GPS positions reported by agents.
 */
export function AgentLocationsProvider({
  children,
  service = agentLocationService,
}: {
  children: ReactNode;
  service?: LocationService;
}) {
  const [locations, setLocations] = useState<AgentLocation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isLive, setIsLive] = useState(true);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [reloadSignal, setReloadSignal] = useState(0);
  const [isTabVisible, setIsTabVisible] = useState(
    () => typeof document === "undefined" || !document.hidden
  );

  // Pause live updates for a tab nobody is looking at.
  useEffect(() => {
    const onVisibilityChange = () => setIsTabVisible(!document.hidden);
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () =>
      document.removeEventListener("visibilitychange", onVisibilityChange);
  }, []);

  useEffect(() => {
    let cancelled = false;

    if (!isLive || !isTabVisible) {
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);

    service
      .listLocations()
      .then((snapshot) => {
        if (!cancelled) {
          setLocations(snapshot);
          setLastSyncedAt(new Date().toISOString());
        }
      })
      .catch(() => {
        if (!cancelled) setError("Could not load agent locations.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    const unsubscribe = service.subscribe((next) => {
      if (cancelled) return;
      setLocations(next);
      setLastSyncedAt(new Date().toISOString());
    });

    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [service, isLive, isTabVisible, reloadSignal]);

  const getLocation = useCallback(
    (agentId: string) => locations.find((l) => l.agentId === agentId),
    [locations]
  );

  const reload = useCallback(() => setReloadSignal((n) => n + 1), []);

  const value = useMemo<AgentLocationsContextValue>(
    () => ({
      locations,
      loading,
      error,
      isLive,
      setIsLive,
      getLocation,
      lastSyncedAt,
      reload,
    }),
    [locations, loading, error, isLive, getLocation, lastSyncedAt, reload]
  );

  return (
    <AgentLocationsContext.Provider value={value}>
      {children}
    </AgentLocationsContext.Provider>
  );
}

export function useAgentLocations(): AgentLocationsContextValue {
  const ctx = useContext(AgentLocationsContext);
  if (!ctx) {
    throw new Error(
      "useAgentLocations must be used within AgentLocationsProvider"
    );
  }
  return ctx;
}
