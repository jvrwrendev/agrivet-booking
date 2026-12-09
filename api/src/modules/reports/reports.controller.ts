import { asyncHandler } from "../../lib/async-handler.js";
import { sendSuccess } from "../../lib/api-response.js";
import type { AuthenticatedRequest } from "../auth/auth.types.js";
import * as reportsService from "./reports.service.js";
import { recordAudit } from "../audit-logs/audit-logs.service.js";
import type {
  ReportExportQueryDto,
  ReportsQueryDto,
} from "./dto/index.js";

type ReportsRequest = AuthenticatedRequest<
  Record<string, string>,
  unknown,
  unknown,
  Record<string, string | string[] | undefined>
>;

export const getReportsController = asyncHandler(
  async (req: ReportsRequest, res) => {
    const query = req.query as unknown as ReportsQueryDto;
    const report = await reportsService.generateReports(query, req.user?.role);
    return sendSuccess(res, report);
  },
);

export const exportReportsController = asyncHandler(
  async (req: ReportsRequest, res) => {
    const query = req.query as unknown as ReportExportQueryDto;
    const file = await reportsService.generateReportExport(query, req.user?.role);
    await recordAudit({
      actorId: req.user?.id ?? null,
      actorName: req.user?.name ?? "Administrator",
      actorRole: req.user?.role ?? null,
      action: "Export",
      module: "Reports",
      entityType: "Report",
      description: `Exported ${query.format.toUpperCase()} analytics report`,
      newValues: { format: query.format, report: query.report ?? "overview", filters: query },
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
