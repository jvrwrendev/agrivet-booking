import { Router } from "express";
import { requireRole } from "../../middleware/role.middleware.js";
import { validateQuery } from "../../middleware/validation.middleware.js";
import {
  exportAuditDataController,
  listAccountStatusHistoryController,
  listAuditLogsController,
  listLoginHistoryController,
} from "./audit-logs.controller.js";
import {
  auditExportQueryDto,
  listAccountStatusHistoryQueryDto,
  listAuditLogsQueryDto,
  listLoginHistoryQueryDto,
} from "./dto/index.js";

export const auditLogsRouter = Router();
auditLogsRouter.use(requireRole("ADMIN"));

auditLogsRouter.get(
  "/",
  validateQuery(listAuditLogsQueryDto),
  listAuditLogsController,
);

auditLogsRouter.get(
  "/login-history",
  validateQuery(listLoginHistoryQueryDto),
  listLoginHistoryController,
);

auditLogsRouter.get(
  "/account-status",
  validateQuery(listAccountStatusHistoryQueryDto),
  listAccountStatusHistoryController,
);

auditLogsRouter.get(
  "/export",
  validateQuery(auditExportQueryDto),
  exportAuditDataController,
);
