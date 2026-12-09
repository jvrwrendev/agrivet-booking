import type { Prisma } from "@prisma/client";
import PDFDocument from "pdfkit";
import { prisma } from "../../lib/prisma.js";
import { auditContext } from "../../lib/audit-context.js";
import type {
  AuditExportQueryDto,
  ListAccountStatusHistoryQueryDto,
  ListAuditLogsQueryDto,
  ListLoginHistoryQueryDto,
} from "./dto/index.js";

const SENSITIVE_KEY =
  /(password|passcode|token|otp|secret|credential|authorization|cookie|api[-_]?key|private[-_]?key)/i;

function redactValue(value: unknown, depth = 0): unknown {
  if (value === null || value === undefined) return value;
  if (depth > 8) return "[TRUNCATED]";
  if (Array.isArray(value)) {
    return value.slice(0, 200).map((item) => redactValue(item, depth + 1));
  }
  if (typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
      out[key] = SENSITIVE_KEY.test(key)
        ? "[REDACTED]"
        : redactValue(item, depth + 1);
    }
    return out;
  }
  if (typeof value === "string" && value.length > 4000) {
    return `${value.slice(0, 4000)}…[truncated]`;
  }
  return value;
}

export interface RecordAuditInput {
  actorId?: string | null;
  actorName: string;
  actorRole?: string | null;
  action: string;
  module: string;
  entityType?: string | null;
  entityId?: string | null;
  description: string;
  status?: "SUCCESS" | "FAILED";
  previousValues?: unknown;
  newValues?: unknown;
  ipAddress?: string | null;
  userAgent?: string | null;
  metadata?: unknown;
}

/**
 * Writes an audit record. Pass the active Prisma transaction client when the
 * audit must commit atomically with the business change.
 */
export async function recordAudit(
  data: RecordAuditInput,
  client: Prisma.TransactionClient | typeof prisma = prisma,
) {
  const created = await client.auditLog.create({
    data: {
      actorId: data.actorId ?? null,
      actorName: data.actorName,
      actorRole: data.actorRole ?? null,
      action: data.action,
      module: data.module,
      entityType: data.entityType ?? null,
      entityId: data.entityId ?? null,
      description: data.description,
      status: data.status ?? "SUCCESS",
      previousValues: (redactValue(data.previousValues) ?? null) as Prisma.InputJsonValue,
      newValues: (redactValue(data.newValues) ?? null) as Prisma.InputJsonValue,
      ipAddress: data.ipAddress ?? null,
      userAgent: data.userAgent ?? null,
      metadata: (redactValue(data.metadata) ?? null) as Prisma.InputJsonValue,
    },
  });
  // The generic middleware skips its own row when a service already wrote a
  // detailed, transaction-scoped audit for this request.
  const context = auditContext.getStore();
  if (context) context.explicitRecorded = true;
  return created;
}

/* -------------------------------------------------------------------------- */
/* Shared helpers                                                              */
/* -------------------------------------------------------------------------- */

/** Midnight today in the app's operating timezone (Asia/Manila). */
function todayStart(): Date {
  const ymd = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Manila",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
  return new Date(`${ymd}T00:00:00+08:00`);
}

function dateRange(from?: string, to?: string): Prisma.DateTimeFilter | undefined {
  if (!from && !to) return undefined;
  return {
    ...(from ? { gte: new Date(from) } : {}),
    ...(to ? { lte: new Date(to) } : {}),
  };
}

function paged<T>(items: T[], total: number, page: number, pageSize: number) {
  return {
    items,
    total,
    page,
    pageSize,
    totalPages: Math.ceil(total / pageSize) || 1,
  };
}

function csvEscape(value: unknown): string {
  const text = value == null ? "" : String(value);
  return /[",\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

function buildPdf(
  title: string,
  headers: string[],
  rows: unknown[][],
): Promise<Buffer> {
  const doc = new PDFDocument({ margin: 32, size: "A4", layout: "landscape" });
  const chunks: Buffer[] = [];
  doc.on("data", (chunk: Buffer) => chunks.push(chunk));
  const finished = new Promise<Buffer>((resolve) => {
    doc.on("end", () => resolve(Buffer.concat(chunks)));
  });

  doc.fontSize(16).font("Helvetica-Bold").text(title);
  doc.moveDown(0.5);
  doc.fontSize(8).font("Helvetica-Bold").text(headers.join("  |  "));
  doc.moveDown(0.25);
  doc.font("Helvetica").fontSize(7);
  for (const row of rows) {
    if (doc.y > 540) doc.addPage();
    doc.text(row.map((cell) => String(cell ?? "")).join("  |  "), {
      width: 770,
    });
  }
  doc.end();
  return finished;
}

/* -------------------------------------------------------------------------- */
/* Audit events                                                                */
/* -------------------------------------------------------------------------- */

function auditWhere(query: {
  module?: string;
  action?: string;
  actorId?: string;
  status?: "SUCCESS" | "FAILED";
  search?: string;
  from?: string;
  to?: string;
}): Prisma.AuditLogWhereInput {
  const where: Prisma.AuditLogWhereInput = {};
  if (query.module) where.module = query.module;
  if (query.action) where.action = query.action;
  if (query.actorId) where.actorId = query.actorId;
  if (query.status) where.status = query.status;
  if (query.search) {
    where.OR = [
      { description: { contains: query.search, mode: "insensitive" } },
      { actorName: { contains: query.search, mode: "insensitive" } },
      { entityType: { contains: query.search, mode: "insensitive" } },
      { entityId: { contains: query.search, mode: "insensitive" } },
      { module: { contains: query.search, mode: "insensitive" } },
    ];
  }
  const range = dateRange(query.from, query.to);
  if (range) where.createdAt = range;
  return where;
}

export async function listAuditLogs(query: ListAuditLogsQueryDto) {
  const where = auditWhere(query);
  const [total, items, today] = await Promise.all([
    prisma.auditLog.count({ where }),
    prisma.auditLog.findMany({
      where,
      orderBy: { [query.sortBy]: query.sortOrder } as Prisma.AuditLogOrderByWithRelationInput,
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
    }),
    prisma.auditLog.count({
      where: { ...where, createdAt: { ...(where.createdAt as object), gte: todayStart() } },
    }),
  ]);
  const [success, failed] = query.status
    ? [query.status === "SUCCESS" ? total : 0, query.status === "FAILED" ? total : 0]
    : await Promise.all([
        prisma.auditLog.count({ where: { ...where, status: "SUCCESS" } }),
        prisma.auditLog.count({ where: { ...where, status: "FAILED" } }),
      ]);

  return {
    ...paged(
      items.map((i) => ({ ...i, createdAt: i.createdAt.toISOString() })),
      total,
      query.page,
      query.pageSize,
    ),
    summary: { total, today, success, failed },
  };
}

/* -------------------------------------------------------------------------- */
/* Login history                                                               */
/* -------------------------------------------------------------------------- */

export async function listLoginHistory(query: ListLoginHistoryQueryDto) {
  const where: Prisma.LoginHistoryWhereInput = {};
  if (query.search) {
    where.OR = [
      { email: { contains: query.search, mode: "insensitive" } },
      { reason: { contains: query.search, mode: "insensitive" } },
      { ipAddress: { contains: query.search, mode: "insensitive" } },
      { user: { name: { contains: query.search, mode: "insensitive" } } },
    ];
  }
  if (query.success) where.success = query.success === "true";
  const range = dateRange(query.from, query.to);
  if (range) where.createdAt = range;

  const [total, items, today] = await Promise.all([
    prisma.loginHistory.count({ where }),
    prisma.loginHistory.findMany({
      where,
      orderBy: { [query.sortBy]: query.sortOrder } as Prisma.LoginHistoryOrderByWithRelationInput,
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
      include: { user: { select: { id: true, name: true, role: true } } },
    }),
    prisma.loginHistory.count({
      where: { ...where, createdAt: { ...(where.createdAt as object), gte: todayStart() } },
    }),
  ]);
  const successFilter = query.success ? query.success === "true" : null;
  const [success, failed] =
    successFilter === null
      ? await Promise.all([
          prisma.loginHistory.count({ where: { ...where, success: true } }),
          prisma.loginHistory.count({ where: { ...where, success: false } }),
        ])
      : [successFilter ? total : 0, successFilter ? 0 : total];

  return {
    ...paged(
      items.map((i) => ({ ...i, createdAt: i.createdAt.toISOString() })),
      total,
      query.page,
      query.pageSize,
    ),
    summary: { total, today, success, failed },
  };
}

/* -------------------------------------------------------------------------- */
/* Account status history                                                      */
/* -------------------------------------------------------------------------- */

export async function listAccountStatusHistory(
  query: ListAccountStatusHistoryQueryDto,
) {
  const where: Prisma.AccountStatusHistoryWhereInput = {};
  if (query.status) where.status = query.status;
  if (query.search) {
    where.OR = [
      { user: { name: { contains: query.search, mode: "insensitive" } } },
      { user: { email: { contains: query.search, mode: "insensitive" } } },
      { actorName: { contains: query.search, mode: "insensitive" } },
      { reason: { contains: query.search, mode: "insensitive" } },
    ];
  }
  const range = dateRange(query.from, query.to);
  if (range) where.createdAt = range;

  const [total, items, today] = await Promise.all([
    prisma.accountStatusHistory.count({ where }),
    prisma.accountStatusHistory.findMany({
      where,
      orderBy: { [query.sortBy]: query.sortOrder } as Prisma.AccountStatusHistoryOrderByWithRelationInput,
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
      include: {
        user: { select: { id: true, name: true, email: true, role: true } },
      },
    }),
    prisma.accountStatusHistory.count({
      where: { ...where, createdAt: { ...(where.createdAt as object), gte: todayStart() } },
    }),
  ]);

  return {
    ...paged(
      items.map((i) => ({ ...i, createdAt: i.createdAt.toISOString() })),
      total,
      query.page,
      query.pageSize,
    ),
    summary: { total, today, success: total, failed: 0 },
  };
}

/* -------------------------------------------------------------------------- */
/* Export                                                                      */
/* -------------------------------------------------------------------------- */

export async function exportAuditData(query: AuditExportQueryDto) {
  let title = "Audit Events";
  let headers: string[] = [];
  let rows: unknown[][] = [];

  if (query.scope === "audit") {
    const where = auditWhere(query);
    const items = await prisma.auditLog.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: 5000,
    });
    title = "Audit Events";
    headers = ["Date", "Actor", "Role", "Module", "Action", "Status", "Description", "Entity", "Entity ID", "IP"];
    rows = items.map((i) => [
      i.createdAt.toISOString(),
      i.actorName,
      i.actorRole ?? "",
      i.module,
      i.action,
      i.status,
      i.description,
      i.entityType ?? "",
      i.entityId ?? "",
      i.ipAddress ?? "",
    ]);
  } else if (query.scope === "login") {
    const where: Prisma.LoginHistoryWhereInput = {};
    if (query.search) {
      where.OR = [
        { email: { contains: query.search, mode: "insensitive" } },
        { reason: { contains: query.search, mode: "insensitive" } },
      ];
    }
    if (query.success) where.success = query.success === "true";
    const range = dateRange(query.from, query.to);
    if (range) where.createdAt = range;
    const items = await prisma.loginHistory.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: 5000,
      include: { user: { select: { name: true, role: true } } },
    });
    title = "Login History";
    headers = ["Date", "Email", "User", "Role", "Success", "Reason", "IP", "User Agent"];
    rows = items.map((i) => [
      i.createdAt.toISOString(),
      i.email,
      i.user?.name ?? "",
      i.user?.role ?? "",
      i.success ? "Yes" : "No",
      i.reason ?? "",
      i.ipAddress ?? "",
      i.userAgent ?? "",
    ]);
  } else {
    const where: Prisma.AccountStatusHistoryWhereInput = {};
    if (query.accountStatus) where.status = query.accountStatus;
    const range = dateRange(query.from, query.to);
    if (range) where.createdAt = range;
    const items = await prisma.accountStatusHistory.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: 5000,
      include: { user: { select: { name: true, email: true, role: true } } },
    });
    title = "Account Status History";
    headers = ["Date", "User", "Email", "Role", "Previous", "Status", "Reason", "Actor"];
    rows = items.map((i) => [
      i.createdAt.toISOString(),
      i.user.name,
      i.user.email,
      i.user.role,
      i.previousStatus ?? "",
      i.status,
      i.reason ?? "",
      i.actorName ?? "",
    ]);
  }

  const date = new Date().toISOString().slice(0, 10);
  if (query.format === "pdf") {
    return {
      filename: `agrivet-audit-${query.scope}-${date}.pdf`,
      contentType: "application/pdf",
      body: await buildPdf(title, headers, rows),
    };
  }
  const csv = [
    headers.map(csvEscape).join(","),
    ...rows.map((row) => row.map(csvEscape).join(",")),
  ].join("\n");
  return {
    filename: `agrivet-audit-${query.scope}-${date}.csv`,
    contentType: "text/csv; charset=utf-8",
    body: csv,
  };
}
