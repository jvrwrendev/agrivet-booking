import type { AppModule } from "../../app.module.js";
import { settingsRouter } from "./settings.routes.js";

export const settingsModule: AppModule = {
  name: "settings",
  basePath: "/api/v1/settings",
  router: settingsRouter,
};