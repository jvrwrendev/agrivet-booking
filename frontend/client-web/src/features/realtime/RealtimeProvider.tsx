import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  type ReactNode,
} from "react";
import { io, type Socket } from "socket.io-client";

import { getBearerToken } from "@/lib/api-client";
import { useAuth } from "@/hooks/useAuth";

export interface DataChangeEvent {
  type: "data:changed";
  id: string;
  entity: string;
  action: string;
  ids?: string[];
  at: string;
}

type Listener = (event: DataChangeEvent | null) => void;

interface RealtimeContextValue {
  subscribe: (entity: string, listener: Listener) => () => void;
}

const RealtimeContext = createContext<RealtimeContextValue | null>(null);

const DEBOUNCE_MS = 250;
const SEEN_LIMIT = 500;

/**
 * One authenticated Socket.IO connection for the whole web app.
 *
 * Events only carry ids/entity names; subscribers re-fetch through the normal
 * API so PostgreSQL remains the source of truth and RBAC stays enforced.
 */
export function RealtimeProvider({ children }: { children: ReactNode }) {
  const { isAuthenticated } = useAuth();
  const listenersRef = useRef(new Map<string, Set<Listener>>());
  const timersRef = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  const seenRef = useRef(new Set<string>());

  const notify = useCallback((entity: string, event: DataChangeEvent | null) => {
    const listeners = listenersRef.current.get(entity);
    if (listeners) {
      for (const listener of listeners) listener(event);
    }
  }, []);

  const schedule = useCallback(
    (entity: string, event: DataChangeEvent | null) => {
      const existing = timersRef.current.get(entity);
      if (existing) clearTimeout(existing);
      timersRef.current.set(
        entity,
        setTimeout(() => {
          timersRef.current.delete(entity);
          notify(entity, event);
        }, DEBOUNCE_MS),
      );
    },
    [notify],
  );

  useEffect(() => {
    if (!isAuthenticated) return;

    const timers = timersRef.current;
    let hasConnected = false;
    const socket: Socket = io(import.meta.env.VITE_SOCKET_URL || "/", {
      path: "/socket.io",
      withCredentials: true,
      auth: { token: getBearerToken() },
      transports: ["websocket", "polling"],
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 10_000,
      timeout: 10_000,
    });

    const onConnect = () => {
      if (!hasConnected) {
        hasConnected = true;
        return;
      }
      // Reconnected after an interruption: force subscribers to resync.
      schedule("*", null);
    };

    const onData = (event: DataChangeEvent) => {
      if (!event?.id || seenRef.current.has(event.id)) return;
      seenRef.current.add(event.id);
      if (seenRef.current.size > SEEN_LIMIT) {
        const oldest = seenRef.current.values().next().value;
        if (oldest) seenRef.current.delete(oldest);
      }
      schedule(event.entity, event);
    };

    socket.on("connect", onConnect);
    socket.on("data:changed", onData);

    return () => {
      socket.off("connect", onConnect);
      socket.off("data:changed", onData);
      socket.disconnect();
      for (const timer of timers.values()) clearTimeout(timer);
      timers.clear();
    };
  }, [isAuthenticated, schedule]);

  const subscribe = useCallback((entity: string, listener: Listener) => {
    let listeners = listenersRef.current.get(entity);
    if (!listeners) {
      listeners = new Set();
      listenersRef.current.set(entity, listeners);
    }
    listeners.add(listener);
    return () => {
      listeners?.delete(listener);
      if (listeners && listeners.size === 0) {
        listenersRef.current.delete(entity);
      }
    };
  }, []);

  const value = useMemo(() => ({ subscribe }), [subscribe]);

  return (
    <RealtimeContext.Provider value={value}>{children}</RealtimeContext.Provider>
  );
}

export function useRealtime(): RealtimeContextValue {
  const ctx = useContext(RealtimeContext);
  if (!ctx) throw new Error("useRealtime must be used within RealtimeProvider");
  return ctx;
}

/**
 * Re-runs `callback` (debounced by the provider) when any of the given
 * entities changes. `*` also fires after a reconnect so data missed while
 * offline is resynchronized.
 */
export function useRealtimeRefresh(
  entities: string | string[],
  callback: () => void,
): void {
  const { subscribe } = useRealtime();
  const callbackRef = useRef(callback);
  useEffect(() => {
    callbackRef.current = callback;
  }, [callback]);

  const key = Array.isArray(entities) ? entities.join("|") : entities;
  useEffect(() => {
    const names = key.split("|").filter(Boolean);
    const unsubscribe = [...names, "*"].map((name) =>
      subscribe(name, () => callbackRef.current()),
    );
    return () => {
      for (const off of unsubscribe) off();
    };
  }, [key, subscribe]);
}
