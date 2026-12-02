import { asyncHandler } from "../../lib/async-handler.js";
import { sendSuccess } from "../../lib/api-response.js";
import type { AuthenticatedRequest } from "../auth/auth.types.js";
import * as svc from "./notifications.service.js";

export const listNotificationsController = asyncHandler(async (req: AuthenticatedRequest, res) => {
  const q = req.query as any;
  const result = await svc.listNotifications(req.user.id, Number(q.page ?? 1), Number(q.pageSize ?? 20), q.unreadOnly === "true" || q.unreadOnly === true);
  return sendSuccess(res, result);
});

export const markReadController = asyncHandler(async (req: AuthenticatedRequest<{ id: string }>, res) => {
  const n = await svc.markRead(req.user.id, req.params.id);
  return sendSuccess(res, { notification: n });
});

export const markAllReadController = asyncHandler(async (req: AuthenticatedRequest, res) => {
  await svc.markAllRead(req.user.id);
  return sendSuccess(res, { message: "All notifications marked as read" });
});