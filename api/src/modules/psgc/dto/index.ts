import { z } from "zod";

export const psgcCodeParamsDto = z.object({
  code: z
    .string()
    .trim()
    .regex(/^\d{9,10}$/, "Invalid PSGC code"),
});
export type PsgcCodeParamsDto = z.infer<typeof psgcCodeParamsDto>;
