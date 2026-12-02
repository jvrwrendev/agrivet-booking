import { z } from "zod";

export const listNotificationsQueryDto = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  unreadOnly: z.coerce.boolean().default(false),
});

export type ListNotificationsQueryDto = z.infer<typeof listNotificationsQueryDto>;