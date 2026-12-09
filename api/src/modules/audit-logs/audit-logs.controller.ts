import { asyncHandler } from "../../lib/async-handler.js";
import { sendSuccess } from "../../lib/api-response.js";
import type { AuthenticatedRequest } from "../auth/auth.types.js";
import * as auditService from "./audit-logs.service.js";
import type {
  AuditExportQueryDto,
  ListAccountStatusHistoryQueryDto,
  ListAuditLogsQueryDto,
  ListLoginHistoryQueryDto,
} from "./dto/index.js";

type AuditRequest = AuthenticatedRequest<
  Record<string, string>,
  unknown,
  unknown,
  Record<string, string | string[] | undefined>
>;

export const listAuditLogsController = asyncHandler(
  async (req: AuditRequest, res) => {
    const result = await auditService.listAuditLogs(
      req.query as unknown as ListAuditLogsQueryDto,
    );
    return sendSuccess(res, result);
  },
);

export const listLoginHistoryController = asyncHandler(
  async (req: AuditRequest, res) => {
    const result = await auditService.listLoginHistory(
      req.query as unknown as ListLoginHistoryQueryDto,
    );
    return sendSuccess(res, result);
  },
);

export const listAccountStatusHistoryController = asyncHandler(
  async (req: AuditRequest, res) => {
    const result = await auditService.listAccountStatusHistory(
      req.query as unknown as ListAccountStatusHistoryQueryDto,
    );
    return sendSuccess(res, result);
  },
);

export const exportAuditDataController = asyncHandler(
  async (req: AuditRequest, res) => {
    const query = req.query as unknown as AuditExportQueryDto;
    const file = await auditService.exportAuditData(query);

    await auditService.recordAudit({
      actorId: req.user.id,
      actorName: req.user.name,
      actorRole: req.user.role,
      action: "Export",
      module: "Audit Logs",
      entityType: "AuditLog",
      description: `Exported ${query.scope} audit data as ${query.format.toUpperCase()}`,
      newValues: { scope: query.scope, format: query.format, filters: query },
      ipAddress: req.ip,
      userAgent: req.headers["user-agent"] ?? null,
    });

    res.setHeader("Content-Type", file.contentType);
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="${file.filename}"`,
    );
    return res.status(200).send(file.body);
  },
);
