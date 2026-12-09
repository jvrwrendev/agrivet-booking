import { useEffect, useRef } from "react";
import { subscribeRealtime } from "@/lib/realtime";

/**
 * Re-runs `callback` (debounced by the realtime client) when any entity
 * changes. The `*` subscription also fires after a reconnect so data missed
 * during an interruption is reloaded.
 */
export function useRealtimeRefresh(
  entities: string | string[],
  callback: () => void,
): void {
  const callbackRef = useRef(callback);
  useEffect(() => {
    callbackRef.current = callback;
  }, [callback]);

  const key = Array.isArray(entities) ? entities.join("|") : entities;
  useEffect(() => {
    const names = key.split("|").filter(Boolean);
    const unsubscribe = [...names, "*"].map((name) =>
      subscribeRealtime(name, () => callbackRef.current()),
    );
    return () => {
      for (const off of unsubscribe) off();
    };
  }, [key]);
}
