import { z } from "zod";

export const updateUserStatusDto = z.object({
  status: z.enum([
    "ACTIVE",
    "INACTIVE",
    "SUSPENDED",
    "PENDING",
    "APPROVED",
    "DECLINED",
  ]),
  reason: z.string().trim().max(500).optional(),
});

export type UpdateUserStatusDto = z.infer<typeof updateUserStatusDto>;
