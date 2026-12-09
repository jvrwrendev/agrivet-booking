import type { AppModule } from "../../app.module.js";
import { psgcRouter } from "./psgc.routes.js";

export const psgcModule: AppModule = {
  name: "psgc",
  basePath: "/api/v1/psgc",
  router: psgcRouter,
};
