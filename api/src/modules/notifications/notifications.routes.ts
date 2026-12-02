import { Router } from "express";
import { validateQuery } from "../../middleware/validation.middleware.js";
import { listNotificationsController, markAllReadController, markReadController } from "./notifications.controller.js";
import { listNotificationsQueryDto } from "./dto/index.js";

export const notificationsRouter = Router();
notificationsRouter.get("/", validateQuery(listNotificationsQueryDto), listNotificationsController);
notificationsRouter.patch("/:id/read", markReadController);
notificationsRouter.post("/read-all", markAllReadController);