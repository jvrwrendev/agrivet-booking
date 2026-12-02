import type { AppModule } from "../../app.module.js";
import { notificationsRouter } from "./notifications.routes.js";

export const notificationsModule: AppModule = {
  name: "notifications",
  basePath: "/api/v1/notifications",
  router: notificationsRouter,
};