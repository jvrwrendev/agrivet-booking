import { z } from "zod";

export const listAuditLogsQueryDto = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  module: z.string().trim().max(80).optional(),
  action: z.string().trim().max(80).optional(),
  actorId: z.string().trim().max(80).optional(),
  search: z.string().trim().max(200).optional(),
  from: z.string().datetime().optional(),
  to: z.string().datetime().optional(),
});

export type ListAuditLogsQueryDto = z.infer<typeof listAuditLogsQueryDto>;