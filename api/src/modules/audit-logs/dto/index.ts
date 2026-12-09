import { z } from "zod";

const pagination = {
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
};

const dateRange = {
  from: z.string().datetime().optional(),
  to: z.string().datetime().optional(),
};

export const listAuditLogsQueryDto = z.object({
  ...pagination,
  module: z.string().trim().max(80).optional(),
  action: z.string().trim().max(80).optional(),
  actorId: z.string().trim().max(80).optional(),
  status: z.enum(["SUCCESS", "FAILED"]).optional(),
  search: z.string().trim().max(200).optional(),
  ...dateRange,
  sortBy: z
    .enum(["createdAt", "actorName", "action", "module", "status"])
    .default("createdAt"),
  sortOrder: z.enum(["asc", "desc"]).default("desc"),
});
export type ListAuditLogsQueryDto = z.infer<typeof listAuditLogsQueryDto>;

export const listLoginHistoryQueryDto = z.object({
  ...pagination,
  search: z.string().trim().max(200).optional(),
  success: z.enum(["true", "false"]).optional(),
  ...dateRange,
  sortBy: z.enum(["createdAt", "email", "success"]).default("createdAt"),
  sortOrder: z.enum(["asc", "desc"]).default("desc"),
});
export type ListLoginHistoryQueryDto = z.infer<typeof listLoginHistoryQueryDto>;

export const listAccountStatusHistoryQueryDto = z.object({
  ...pagination,
  search: z.string().trim().max(200).optional(),
  status: z
    .enum(["ACTIVE", "INACTIVE", "SUSPENDED", "PENDING", "APPROVED", "DECLINED"])
    .optional(),
  ...dateRange,
  sortBy: z.enum(["createdAt", "status", "actorName"]).default("createdAt"),
  sortOrder: z.enum(["asc", "desc"]).default("desc"),
});
export type ListAccountStatusHistoryQueryDto = z.infer<
  typeof listAccountStatusHistoryQueryDto
>;

export const auditExportQueryDto = z.object({
  scope: z.enum(["audit", "login", "status"]).default("audit"),
  format: z.enum(["csv", "pdf"]).default("csv"),
  module: z.string().trim().max(80).optional(),
  action: z.string().trim().max(80).optional(),
  actorId: z.string().trim().max(80).optional(),
  status: z.enum(["SUCCESS", "FAILED"]).optional(),
  accountStatus: z
    .enum(["ACTIVE", "INACTIVE", "SUSPENDED", "PENDING", "APPROVED", "DECLINED"])
    .optional(),
  search: z.string().trim().max(200).optional(),
  success: z.enum(["true", "false"]).optional(),
  from: z.string().datetime().optional(),
  to: z.string().datetime().optional(),
});
export type AuditExportQueryDto = z.infer<typeof auditExportQueryDto>;
