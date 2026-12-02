import { prisma } from "../../lib/prisma.js";
import type { ListAuditLogsQueryDto } from "./dto/index.js";

export async function listAuditLogs(query: ListAuditLogsQueryDto) {
  const where: any = {};
  if (query.module) where.module = query.module;
  if (query.action) where.action = query.action;
  if (query.actorId) where.actorId = query.actorId;
  if (query.search) {
    where.OR = [
      { description: { contains: query.search, mode: "insensitive" } },
      { actorName: { contains: query.search, mode: "insensitive" } },
      { entityType: { contains: query.search, mode: "insensitive" } },
      { entityId: { contains: query.search, mode: "insensitive" } },
    ];
  }
  if (query.from || query.to) {
    where.createdAt = {};
    if (query.from) where.createdAt.gte = new Date(query.from);
    if (query.to) where.createdAt.lte = new Date(query.to);
  }

  const [total, items] = await Promise.all([
    prisma.auditLog.count({ where }),
    prisma.auditLog.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
      select: {
        id: true,
        actorId: true,
        actorName: true,
        action: true,
        module: true,
        entityType: true,
        entityId: true,
        description: true,
        ipAddress: true,
        userAgent: true,
        metadata: true,
        createdAt: true,
      },
    }),
  ]);

  return {
    items: items.map((i) => ({ ...i, createdAt: i.createdAt.toISOString() })),
    total,
    page: query.page,
    pageSize: query.pageSize,
    totalPages: Math.ceil(total / query.pageSize) || 1,
  };
}

export async function recordAudit(data: {
  actorId?: string | null;
  actorName: string;
  action: string;
  module: string;
  entityType?: string;
  entityId?: string;
  description: string;
  ipAddress?: string;
  userAgent?: string;
  metadata?: unknown;
}) {
  await prisma.auditLog.create({
    data: {
      actorId: data.actorId ?? null,
      actorName: data.actorName,
      action: data.action,
      module: data.module,
      entityType: data.entityType,
      entityId: data.entityId,
      description: data.description,
      ipAddress: data.ipAddress,
      userAgent: data.userAgent,
      metadata: (data.metadata ?? null) as any,
    },
  });
}