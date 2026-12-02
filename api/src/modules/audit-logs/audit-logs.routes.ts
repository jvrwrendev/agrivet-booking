import { Router } from "express";
import { requireRole } from "../../middleware/role.middleware.js";
import { validateQuery } from "../../middleware/validation.middleware.js";
import { listAuditLogsController } from "./audit-logs.controller.js";
import { listAuditLogsQueryDto } from "./dto/index.js";

export const auditLogsRouter = Router();
auditLogsRouter.use(requireRole("ADMIN"));
auditLogsRouter.get("/", validateQuery(listAuditLogsQueryDto), listAuditLogsController);