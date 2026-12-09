import { randomUUID } from "node:crypto";
import type { Server as HttpServer } from "node:http";
import type { Role } from "@prisma/client";
import { Server } from "socket.io";
import { WebSocket, WebSocketServer } from "ws";
import { AUTH_COOKIE_NAME } from "../constants.js";
import { env } from "../config/env.js";
import { verifyAccessToken } from "./jwt.js";
import { prisma } from "./prisma.js";

type AgentLocationPayload = {
  agentId: string;
  agentName: string;
  avatar: string | null;
  latitude: number | null;
  longitude: number | null;
  accuracy: number | null;
  speed: number | null;
  heading: number | null;
  locationLabel: string | null;
  status: "online" | "inactive" | "offline" | "gps_unavailable";
  isLive: boolean;
  isTracking: boolean;
  gpsAvailable: boolean;
  lastSeenAt: string | null;
  recordedAt: string | null;
  updatedAt: string | null;
};

interface RealtimeUser {
  id: string;
  role: Role;
  branchId: string | null;
  agentId: string | null;
}

export interface DataChangeInput {
  /** Domain/module name, e.g. "bookings", "branch-orders", "inventory". */
  entity: string;
  /** created | updated | deleted | status_changed | assignment_changed | ... */
  action: string;
  /** Primary record ids affected by the change. */
  ids?: string[];
  /** Roles that may see this module (role rooms). */
  roles?: Role[];
  /** Specific user ids (user rooms), used for targeted updates. */
  userIds?: string[];
  /** Branch ids (branch rooms). */
  branchIds?: string[];
  /** Agent profile ids (agent rooms). */
  agentIds?: string[];
}

export interface DataChangeEvent extends DataChangeInput {
  type: "data:changed";
  id: string;
  at: string;
}

let io: Server | null = null;
let wss: WebSocketServer | null = null;
const wsRooms = new Map<WebSocket, Set<string>>();

function parseCookies(header: string | undefined): Record<string, string> {
  if (!header) return {};
  return Object.fromEntries(
    header
      .split(";")
      .map((part) => part.trim())
      .filter(Boolean)
      .map((part) => {
        const idx = part.indexOf("=");
        if (idx === -1) return [part, ""];
        return [decodeURIComponent(part.slice(0, idx)), decodeURIComponent(part.slice(idx + 1))];
      }),
  );
}

/**
 * Resolves a realtime connection to an active session. Both Socket.IO and the
 * plain WebSocket endpoint use this so authentication rules cannot drift.
 */
async function resolveRealtimeUser(token: string | undefined): Promise<RealtimeUser | null> {
  if (!token) return null;
  try {
    const payload = verifyAccessToken(token);
    if (typeof payload.sid !== "string") return null;
    const session = await prisma.session.findUnique({
      where: { id: payload.sid },
      include: {
        user: {
          select: {
            id: true,
            role: true,
            status: true,
            emailVerified: true,
            branchId: true,
            agentId: true,
          },
        },
      },
    });
    if (!session || session.revokedAt || session.expiresAt <= new Date()) return null;
    if (
      (session.user.status !== "ACTIVE" && session.user.status !== "APPROVED") ||
      !session.user.emailVerified
    ) {
      return null;
    }
    return {
      id: session.user.id,
      role: session.user.role,
      branchId: session.user.branchId,
      agentId: session.user.agentId,
    };
  } catch {
    return null;
  }
}

function roomsForUser(user: RealtimeUser): string[] {
  const rooms = [`user:${user.id}`, `role:${user.role}`];
  if (user.branchId) rooms.push(`branch:${user.branchId}`);
  if (user.agentId) rooms.push(`agent-profile:${user.agentId}`);
  return rooms;
}

function roomsForEvent(event: DataChangeInput): Set<string> {
  const rooms = new Set<string>();
  for (const role of event.roles ?? []) rooms.add(`role:${role}`);
  for (const id of event.userIds ?? []) rooms.add(`user:${id}`);
  for (const id of event.branchIds ?? []) rooms.add(`branch:${id}`);
  for (const id of event.agentIds ?? []) rooms.add(`agent-profile:${id}`);
  return rooms;
}

function publishToWebSockets(event: DataChangeEvent, rooms: Set<string>): void {
  if (!wss || rooms.size === 0) return;
  const message = JSON.stringify(event);
  for (const [client, clientRooms] of wsRooms) {
    if (client.readyState !== WebSocket.OPEN) continue;
    let matches = false;
    for (const room of clientRooms) {
      if (rooms.has(room)) {
        matches = true;
        break;
      }
    }
    if (matches) client.send(message);
  }
}

/**
 * Publishes a data-change event to the authorized role/user/branch/agent
 * rooms. Call this only after the database transaction has committed.
 */
export function publishDataChange(input: DataChangeInput): DataChangeEvent {
  const event: DataChangeEvent = {
    ...input,
    type: "data:changed",
    id: randomUUID(),
    at: new Date().toISOString(),
  };
  const rooms = roomsForEvent(input);
  if (io) {
    for (const room of rooms) io.to(room).emit("data:changed", event);
  }
  publishToWebSockets(event, rooms);
  return event;
}

export function initRealtime(server: HttpServer) {
  io = new Server(server, {
    // The raw WebSocket endpoint shares this HTTP server. Without this,
    // Engine.IO destroys upgrades it does not own (e.g. /ws).
    destroyUpgrade: false,
    cors: {
      origin: (origin, callback) => {
        if (!origin) return callback(null, true);
        if (env.corsOrigins.includes(origin)) return callback(null, true);
        if (!env.isProduction) return callback(null, true);
        return callback(null, false);
      },
      credentials: true,
    },
  });

  io.use(async (socket, next) => {
    try {
      const cookies = parseCookies(socket.handshake.headers.cookie);
      const authToken = socket.handshake.auth?.token;
      const token =
        cookies[AUTH_COOKIE_NAME] ??
        (typeof authToken === "string" && authToken.length > 0 ? authToken : undefined);
      const user = await resolveRealtimeUser(token);
      if (!user) return next(new Error("Unauthorized"));
      socket.data.user = user;
      next();
    } catch {
      next(new Error("Unauthorized"));
    }
  });

  io.on("connection", (socket) => {
    const user = socket.data.user as RealtimeUser | undefined;
    if (!user) {
      socket.disconnect(true);
      return;
    }
    for (const room of roomsForUser(user)) socket.join(room);
    if (user.role === "ADMIN" || user.role === "SUPER_ADMIN") {
      socket.join("admins:locations");
    }
    // Location confirmations are addressed by user id.
    socket.join(`agent-user:${user.id}`);
  });

  wss = new WebSocketServer({ noServer: true });
  server.on("upgrade", (request, socket, head) => {
    const pathname = new URL(request.url ?? "/", "http://localhost").pathname;
    if (pathname !== "/ws") return;
    wss?.handleUpgrade(request, socket, head, (client) => {
      wss?.emit("connection", client, request);
    });
  });
  wss.on("connection", async (client, request) => {
    const url = new URL(request.url ?? "/ws", "http://localhost");
    const cookies = parseCookies(request.headers.cookie);
    const token = url.searchParams.get("token") ?? cookies[AUTH_COOKIE_NAME];
    const user = await resolveRealtimeUser(token ?? undefined);
    if (!user) {
      client.close(1008, "Unauthorized");
      return;
    }
    wsRooms.set(client, new Set(roomsForUser(user)));
    (client as WebSocket & { isAlive?: boolean }).isAlive = true;
    client.on("pong", () => {
      (client as WebSocket & { isAlive?: boolean }).isAlive = true;
    });
    client.on("close", () => wsRooms.delete(client));
    client.on("error", () => wsRooms.delete(client));
    client.send(JSON.stringify({ type: "ready", userId: user.id, role: user.role }));
  });

  // Drop dead mobile connections so room maps do not grow forever.
  const heartbeat = setInterval(() => {
    for (const client of wsRooms.keys()) {
      const alive = (client as WebSocket & { isAlive?: boolean }).isAlive;
      if (alive === false) {
        client.terminate();
        wsRooms.delete(client);
        continue;
      }
      (client as WebSocket & { isAlive?: boolean }).isAlive = false;
      try {
        client.ping();
      } catch {
        wsRooms.delete(client);
      }
    }
  }, 30_000);
  wss.on("close", () => clearInterval(heartbeat));

  return io;
}

export function publishAgentLocation(location: AgentLocationPayload) {
  if (!io) return;
  io.to("admins:locations").emit("agent:location:update", { location });
  io.to(`agent-user:${location.agentId}`).emit("agent:location:update", { location });
}

export function getRealtime() {
  return io;
}
