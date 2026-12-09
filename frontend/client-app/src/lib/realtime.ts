import { getApiBaseUrl, getBearerToken } from "@/lib/api-client";

export interface DataChangeEvent {
  type: "data:changed";
  id: string;
  entity: string;
  action: string;
  ids?: string[];
  at: string;
}

type Listener = (event: DataChangeEvent | null) => void;

const listeners = new Map<string, Set<Listener>>();
const debounceTimers = new Map<string, ReturnType<typeof setTimeout>>();
const seenIds = new Set<string>();

let realtimeToken: string | null = null;
let tokenProvider: (() => Promise<string | null>) | null = null;

export function setRealtimeToken(token: string | null): void {
  realtimeToken = token;
}

/**
 * Supplies a fresh realtime-scoped token before each (re)connect attempt.
 * This keeps long-lived sockets recoverable after the short-lived token
 * expires, without persisting any credential on the device.
 */
export function setRealtimeTokenProvider(
  provider: (() => Promise<string | null>) | null,
): void {
  tokenProvider = provider;
}

let socket: WebSocket | null = null;
let shouldConnect = false;
let hasConnected = false;
let connecting = false;
let attempts = 0;
let reconnectTimer: ReturnType<typeof setTimeout> | null = null;

const DEBOUNCE_MS = 250;
const SEEN_LIMIT = 500;

function realtimeUrl(): string {
  const root = getApiBaseUrl()
    .replace(/\/api\/v1\/?$/, "")
    .replace(/^http/, "ws");
  const token = realtimeToken ?? getBearerToken();
  return `${root}/ws${token ? `?token=${encodeURIComponent(token)}` : ""}`;
}

function notify(entity: string, event: DataChangeEvent | null): void {
  const set = listeners.get(entity);
  if (!set) return;
  for (const listener of set) listener(event);
}

function schedule(entity: string, event: DataChangeEvent | null): void {
  const existing = debounceTimers.get(entity);
  if (existing) clearTimeout(existing);
  debounceTimers.set(
    entity,
    setTimeout(() => {
      debounceTimers.delete(entity);
      notify(entity, event);
    }, DEBOUNCE_MS),
  );
}

function scheduleReconnect(): void {
  if (!shouldConnect || reconnectTimer) return;
  const delay = Math.min(30_000, 1_000 * 2 ** attempts);
  attempts += 1;
  reconnectTimer = setTimeout(() => {
    reconnectTimer = null;
    void connect();
  }, delay);
}

async function connect(): Promise<void> {
  if (!shouldConnect || connecting) return;
  if (socket && (socket.readyState === 0 || socket.readyState === 1)) return;

  connecting = true;
  try {
    if (tokenProvider) {
      const fresh = await tokenProvider();
      if (fresh) realtimeToken = fresh;
    }
  } finally {
    connecting = false;
  }
  if (!shouldConnect) return;

  const isWeb =
    typeof (globalThis as { document?: unknown }).document !== "undefined";
  if (!realtimeToken && !getBearerToken() && !isWeb) {
    // No credential yet (e.g. native session restore failed): retry when the
    // app next becomes active instead of hammering the server.
    return;
  }

  try {
    socket = new WebSocket(realtimeUrl());
  } catch {
    scheduleReconnect();
    return;
  }

  socket.onopen = () => {
    attempts = 0;
    if (hasConnected) {
      // Data may have changed while offline: ask subscribers to resync.
      schedule("*", null);
    }
    hasConnected = true;
  };

  socket.onmessage = (message) => {
    try {
      const payload = JSON.parse(String(message.data)) as DataChangeEvent;
      if (payload?.type !== "data:changed" || !payload.id) return;
      if (seenIds.has(payload.id)) return;
      seenIds.add(payload.id);
      if (seenIds.size > SEEN_LIMIT) {
        const oldest = seenIds.values().next().value;
        if (oldest) seenIds.delete(oldest);
      }
      schedule(payload.entity, payload);
    } catch {
      // Ignore malformed frames; the next event or reconnect resyncs.
    }
  };

  socket.onclose = () => {
    socket = null;
    scheduleReconnect();
  };

  socket.onerror = () => {
    try {
      socket?.close();
    } catch {
      // onclose handles reconnection.
    }
  };
}

export function startRealtime(): void {
  shouldConnect = true;
  void connect();
}

export function stopRealtime(): void {
  shouldConnect = false;
  attempts = 0;
  hasConnected = false;
  if (reconnectTimer) {
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }
  for (const timer of debounceTimers.values()) clearTimeout(timer);
  debounceTimers.clear();
  if (socket) {
    const current = socket;
    socket = null;
    current.onclose = null;
    current.onerror = null;
    try {
      current.close();
    } catch {
      // Already closed.
    }
  }
}

export function subscribeRealtime(
  entity: string,
  listener: Listener,
): () => void {
  let set = listeners.get(entity);
  if (!set) {
    set = new Set();
    listeners.set(entity, set);
  }
  set.add(listener);
  return () => {
    set?.delete(listener);
    if (set && set.size === 0) listeners.delete(entity);
  };
}
