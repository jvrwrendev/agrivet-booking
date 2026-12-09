import { prisma } from "../../lib/prisma.js";
import { publishDataChange } from "../../lib/realtime.js";

export async function listNotifications(userId: string, page = 1, pageSize = 20, unreadOnly = false) {
  const where: any = { recipientId: userId };
  if (unreadOnly) where.readAt = null;
  const [total, unreadCount, items] = await Promise.all([
    prisma.notification.count({ where }),
    prisma.notification.count({ where: { recipientId: userId, readAt: null } }),
    prisma.notification.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
  ]);
  return {
    items: items.map((i) => ({ ...i, createdAt: i.createdAt.toISOString(), readAt: i.readAt?.toISOString() ?? null })),
    total,
    unreadCount,
    page,
    pageSize,
    totalPages: Math.ceil(total / pageSize) || 1,
  };
}

export async function markRead(userId: string, id: string) {
  const n = await prisma.notification.findFirst({ where: { id, recipientId: userId } });
  if (!n) throw new Error("Not found");
  if (n.readAt) return n;
  const updated = await prisma.notification.update({ where: { id }, data: { readAt: new Date() } });
  publishDataChange({ entity: "notifications", action: "read", ids: [id], userIds: [userId] });
  return updated;
}

export async function markAllRead(userId: string) {
  await prisma.notification.updateMany({ where: { recipientId: userId, readAt: null }, data: { readAt: new Date() } });
  publishDataChange({ entity: "notifications", action: "read_all", userIds: [userId] });
}

export async function createNotification(data: {
  recipientId: string;
  type: string;
  title: string;
  description?: string;
  href?: string;
  payload?: unknown;
  dedupeKey?: string;
}) {
  try {
    const created = await prisma.notification.create({
      data: {
        recipientId: data.recipientId,
        type: data.type,
        title: data.title,
        description: data.description,
        href: data.href,
        payload: (data.payload ?? null) as any,
        dedupeKey: data.dedupeKey ?? null,
      },
    });
    publishDataChange({
      entity: "notifications",
      action: "created",
      ids: [created.id],
      userIds: [data.recipientId],
    });
    return created;
  } catch (e: any) {
    // Unique constraint on dedupeKey -> ignore duplicate
    if (e?.code === "P2002") return null;
    throw e;
  }
}

export async function notifyAdmins(data: Omit<Parameters<typeof createNotification>[0], "recipientId">) {
  const admins = await prisma.user.findMany({
    where: {
      role: { in: ["SUPER_ADMIN", "ADMIN"] },
      status: { in: ["ACTIVE", "APPROVED"] },
    },
    select: { id: true },
  });
  const settings = await (await import("../settings/settings.service.js")).getSettings();
  if (!settings.system.enableNotifications) return;
  await Promise.all(admins.map((a) => createNotification({ ...data, recipientId: a.id })));
}