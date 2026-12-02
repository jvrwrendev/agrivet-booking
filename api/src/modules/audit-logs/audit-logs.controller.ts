import { asyncHandler } from "../../lib/async-handler.js";
import { sendSuccess } from "../../lib/api-response.js";
import type { AuthenticatedRequest } from "../auth/auth.types.js";
import * as auditService from "./audit-logs.service.js";

export const listAuditLogsController = asyncHandler(async (req: AuthenticatedRequest, res) => {
  const result = await auditService.listAuditLogs(req.query as any);
  return sendSuccess(res, result);
});