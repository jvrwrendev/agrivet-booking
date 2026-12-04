import { z } from "zod";

export const ORDER_TYPE_FILTERS = ["all", "agent", "branch"] as const;
export const REPORT_PERIODS = ["daily", "weekly", "monthly", "yearly"] as const;

export const reportsQueryDto = z.object({
  dateFrom: z.coerce.date().optional(),
  dateTo: z.coerce.date().optional(),
  branchId: z.string().trim().max(100).optional(),
  agentId: z.string().trim().max(100).optional(),
  productId: z.string().trim().max(100).optional(),
  categoryId: z.string().trim().max(100).optional(),
  orderType: z.enum(ORDER_TYPE_FILTERS).default("all"),
  period: z.enum(REPORT_PERIODS).default("monthly"),
});

export const reportExportQueryDto = reportsQueryDto.extend({
  format: z.enum(["csv", "excel", "pdf"]).default("csv"),
  report: z
    .enum([
      "all",
      "overview",
      "sales",
      "financial",
      "agents",
      "branches",
      "inventory",
      // legacy values kept for backward compat
      "bookings",
    ])
    .default("all"),
});

export type ReportsQueryDto = z.infer<typeof reportsQueryDto>;
export type ReportExportQueryDto = z.infer<typeof reportExportQueryDto>;
