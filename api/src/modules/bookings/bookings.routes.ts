import { Router } from "express";
import { requireRole } from "../../middleware/role.middleware.js";
import {
  validateBody,
  validateParams,
  validateQuery,
} from "../../middleware/validation.middleware.js";
import {
  applyBookingDiscountController,
  assignBookingController,
  bulkDeleteBookingsController,
  getAgentSalesAnalyticsController,
  recordBookingDepositController,
  createBookingController,
  deleteBookingController,
  getBookingController,
  listBookingsController,
  unassignBookingController,
  updateBookingController,
  updateBookingStatusController,
} from "./bookings.controller.js";
import {
  agentSalesAnalyticsQueryDto,
  applyBookingDiscountDto,
  assignBookingDto,
  bulkDeleteBookingsDto,
  recordBookingDepositDto,
  bookingParamsDto,
  createBookingDto,
  listBookingsQueryDto,
  updateBookingDto,
  updateBookingStatusDto,
} from "./dto/index.js";

export const bookingsRouter = Router();

bookingsRouter.use(requireRole("ADMIN", "AGENT"));

bookingsRouter.get(
  "/",
  validateQuery(listBookingsQueryDto),
  listBookingsController,
);

bookingsRouter.post(
  "/bulk-delete",
  requireRole("SUPER_ADMIN"),
  validateBody(bulkDeleteBookingsDto),
  bulkDeleteBookingsController,
);

bookingsRouter.get(
  "/analytics",
  requireRole("AGENT"),
  validateQuery(agentSalesAnalyticsQueryDto),
  getAgentSalesAnalyticsController,
);

bookingsRouter.get(
  "/:id",
  validateParams(bookingParamsDto),
  getBookingController,
);

bookingsRouter.post(
  "/",
  validateBody(createBookingDto),
  createBookingController,
);

bookingsRouter.patch(
  "/:id",
  requireRole("ADMIN"),
  validateParams(bookingParamsDto),
  validateBody(updateBookingDto),
  updateBookingController,
);

bookingsRouter.delete(
  "/:id",
  requireRole("ADMIN"),
  validateParams(bookingParamsDto),
  deleteBookingController,
);

bookingsRouter.patch(
  "/:id/status",
  validateParams(bookingParamsDto),
  validateBody(updateBookingStatusDto),
  updateBookingStatusController,
);

bookingsRouter.patch(
  "/:id/assign",
  requireRole("SUPER_ADMIN"),
  validateParams(bookingParamsDto),
  validateBody(assignBookingDto),
  assignBookingController,
);

bookingsRouter.delete(
  "/:id/assignment",
  requireRole("SUPER_ADMIN"),
  validateParams(bookingParamsDto),
  unassignBookingController,
);

bookingsRouter.patch(
  "/:id/discount",
  requireRole("ADMIN"),
  validateParams(bookingParamsDto),
  validateBody(applyBookingDiscountDto),
  applyBookingDiscountController,
);

bookingsRouter.post(
  "/:id/deposit",
  requireRole("ADMIN"),
  validateParams(bookingParamsDto),
  validateBody(recordBookingDepositDto),
  recordBookingDepositController,
);
