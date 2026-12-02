import type { AppModule } from "../../app.module.js";
import { auditLogsRouter } from "./audit-logs.routes.js";

export const auditLogsModule: AppModule = {
  name: "audit-logs",
  basePath: "/api/v1/audit-logs",
  router: auditLogsRouter,
};