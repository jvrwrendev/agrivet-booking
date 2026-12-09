import { randomUUID } from "node:crypto";
import type { BookingStatus, Prisma, Role } from "@prisma/client";
import { Prisma as PrismaNamespace } from "@prisma/client";
import { Errors } from "../../lib/app-error.js";
import {
  assignmentActionLabel,
  createdActionLabel,
  discountActionLabel,
  historyLabel,
  statusActionLabel,
  unassignedActionLabel,
  updatedActionLabel,
  withHistoryNote,
} from "../../lib/order-history.js";
import { prisma } from "../../lib/prisma.js";
import { recordAudit } from "../audit-logs/audit-logs.service.js";
import { createNotification, notifyAdmins } from "../notifications/notifications.service.js";
import { getSettings } from "../settings/settings.service.js";
import { ensureStockRow, recordTransaction } from "../inventory/inventory.service.js";
import {
  commitOrderStockInTransaction,
  releaseOrderStockInTransaction,
  type InventoryActor,
} from "../inventory/inventory.service.js";
import type {
  ApplyBookingDiscountDto,
  AssignBookingDto,
  BulkDeleteBookingsDto,
  CreateBookingDto,
  ListBookingsQueryDto,
  UpdateBookingDto,
  UpdateBookingStatusDto,
} from "./dto/index.js";

const BOOKING_INCLUDE = {
  items: { orderBy: { createdAt: "asc" } },
  statusHistory: { orderBy: { createdAt: "asc" } },
} satisfies Prisma.BookingInclude;

type BookingRecord = Prisma.BookingGetPayload<{
  include: typeof BOOKING_INCLUDE;
}>;

export interface BookingActor {
  id: string;
  name: string;
  role?: Role;
  branchId?: string | null;
  agentId?: string | null;
}

export interface BookingItemView {
  id: string;
  productId: string | null;
  productName: string;
  sku: string;
  quantity: number;
  unitPrice: number;
  subtotal: number;
}

export interface BookingStatusHistoryView {
  id: string;
  from: string;
  to: string;
  label: string;
  timestamp: Date;
  by: string;
}

export interface BookingView {
  id: string;
  reference: string;
  customerId: string | null;
  customerName: string;
  customerContact: string | null;
  customerAddress: string | null;
  agentId: string | null;
  agentName: string;
  branchId: string;
  branchName: string;
  bookingDate: Date;
  pickupDate: Date;
  items: BookingItemView[];
  totalQuantity: number;
  subtotal: number;
  discount: number;
  totalAmount: number;
  status: BookingStatus;
  notes: string | null;
  assignedAdminId: string | null;
  assignedAdminName: string | null;
  assignedById: string | null;
  assignedByName: string | null;
  assignmentDate: Date | null;
  createdAt: Date;
  updatedAt: Date;
  statusHistory: BookingStatusHistoryView[];
}

export interface ListBookingsResult {
  bookings: BookingView[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  summary: {
    total: number;
    pending: number;
    completed: number;
    cancelled: number;
    totalAmount: number;
    completedAmount: number;
  };
}

const STATUS_LABELS: Record<BookingStatus, string> = {
  PENDING: "Pending",
  ACCEPTED: "Accepted",
  ASSIGNED: "Assigned",
  ADMIN_ACCEPTED: "Admin accepted",
  REVIEW_ORDER: "Review order",
  CONFIRMED: "Confirmed",
  PROCESSING: "Processing",
  READY: "Ready",
  READY_FOR_DELIVERY: "Ready for delivery",
  DELIVERED: "Delivered",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
  REJECTED: "Rejected",
};

const ALLOWED_TRANSITIONS: Record<BookingStatus, BookingStatus[]> = {
  PENDING: ["ACCEPTED", "REJECTED", "CANCELLED"],
  ACCEPTED: ["ASSIGNED", "REJECTED", "CANCELLED"],
  ASSIGNED: ["ADMIN_ACCEPTED", "REJECTED", "CANCELLED"],
  ADMIN_ACCEPTED: ["REVIEW_ORDER", "REJECTED", "CANCELLED"],
  REVIEW_ORDER: ["PROCESSING", "REJECTED", "CANCELLED"],
  CONFIRMED: ["REVIEW_ORDER", "PROCESSING", "REJECTED", "CANCELLED"],
  PROCESSING: ["REVIEW_ORDER", "READY", "REJECTED", "CANCELLED"],
  READY: ["READY_FOR_DELIVERY", "REJECTED", "CANCELLED"],
  READY_FOR_DELIVERY: ["DELIVERED", "CANCELLED"],
  DELIVERED: ["COMPLETED"],
  COMPLETED: [],
  CANCELLED: [],
  REJECTED: [],
};

const TERMINAL_STATUSES = new Set<BookingStatus>([
  "COMPLETED",
  "CANCELLED",
  "REJECTED",
]);

const STOCK_COMMITTED_STATUSES = new Set<BookingStatus>([
  "CONFIRMED",
  "PROCESSING",
  "READY",
  "READY_FOR_DELIVERY",
  "DELIVERED",
  "COMPLETED",
]);

function toBookingView(booking: BookingRecord): BookingView {
  const items = booking.items.map((item) => ({
    id: item.id,
    productId: item.productId,
    productName: item.productName,
    sku: item.sku,
    quantity: item.quantity,
    unitPrice: Number(item.unitPrice),
    subtotal: Number(item.subtotal),
  }));

  return {
    id: booking.id,
    reference: booking.reference,
    customerId: booking.customerId,
    customerName: booking.customerName,
    customerContact: booking.customerContact,
    customerAddress: booking.customerAddress,
    agentId: booking.agentId,
    agentName: booking.agentName,
    branchId: booking.branchId,
    branchName: booking.branchName,
    bookingDate: booking.bookingDate,
    pickupDate: booking.pickupDate,
    items,
    totalQuantity: items.reduce((sum, item) => sum + item.quantity, 0),
    subtotal: Number(booking.subtotal),
    discount: Number(booking.discount),
    totalAmount: Number(booking.totalAmount),
    status: booking.status,
    notes: booking.notes,
    assignedAdminId: booking.assignedAdminId,
    assignedAdminName: booking.assignedAdminName,
    assignedById: booking.assignedById,
    assignedByName: booking.assignedByName,
    assignmentDate: booking.assignmentDate,
    createdAt: booking.createdAt,
    updatedAt: booking.updatedAt,
    statusHistory: booking.statusHistory.map((entry) => ({
      id: entry.id,
      from: entry.fromStatus?.toLowerCase() ?? "",
      to: entry.toStatus.toLowerCase(),
      label: historyLabel({
        label: entry.label,
        byName: entry.byName,
        toStatus: entry.toStatus,
      }),
      timestamp: entry.createdAt,
      by: entry.byName,
    })),
  };
}

function statusLabel(status: BookingStatus): string {
  return STATUS_LABELS[status];
}

function makeReference(): string {
  const year = new Date().getUTCFullYear();
  const suffix = randomUUID().replace(/-/g, "").slice(0, 6).toUpperCase();
  return `BK-${year}-${suffix}`;
}

function startOfDay(date: Date): Date {
  const result = new Date(date);
  result.setUTCHours(0, 0, 0, 0);
  return result;
}

function endOfDay(date: Date): Date {
  const result = new Date(date);
  if (
    result.getUTCHours() === 0 &&
    result.getUTCMinutes() === 0 &&
    result.getUTCSeconds() === 0 &&
    result.getUTCMilliseconds() === 0
  ) {
    result.setUTCHours(23, 59, 59, 999);
  }
  return result;
}

function normalizeItems(items: { productId: string; quantity: number }[]) {
  const quantities = new Map<string, number>();
  for (const item of items) {
    quantities.set(
      item.productId,
      (quantities.get(item.productId) ?? 0) + item.quantity,
    );
  }
  return [...quantities.entries()].map(([productId, quantity]) => ({
    productId,
    quantity,
  }));
}

async function resolveBranch(
  tx: Prisma.TransactionClient,
  branchId?: string | null,
): Promise<{ id: string; name: string }> {
  if (branchId) {
    const branch = await tx.branch.findUnique({
      where: { id: branchId },
      select: { id: true, name: true },
    });
    if (!branch) throw Errors.badRequest("Branch not found");
    return branch;
  }

  // Agent bookings no longer choose a branch, so default to the oldest active
  // branch for stock and reporting while keeping the stored branch relation.
  const branch = await tx.branch.findFirst({
    where: { status: "ACTIVE" },
    orderBy: { createdAt: "asc" },
    select: { id: true, name: true },
  });
  if (!branch) {
    throw Errors.badRequest("No active branch is available for this booking");
  }
  return branch;
}

async function buildItems(
  tx: Prisma.TransactionClient,
  items: { productId: string; quantity: number }[],
) {
  const normalized = normalizeItems(items);
  const products = await tx.product.findMany({
    where: { id: { in: normalized.map((item) => item.productId) } },
    select: {
      id: true,
      name: true,
      sku: true,
      sellingPrice: true,
      costPrice: true,
      status: true,
    },
  });
  const productMap = new Map(products.map((product) => [product.id, product]));

  const resolved = normalized.map((item) => {
    const product = productMap.get(item.productId);
    if (!product) {
      throw Errors.badRequest(`Product not found: ${item.productId}`);
    }
    if (product.status === "INACTIVE") {
      throw Errors.badRequest(`Product is inactive: ${product.name}`);
    }
    const unitPrice = Number(product.sellingPrice);
    const costPrice = Number(product.costPrice);
    return {
      productId: product.id,
      productName: product.name,
      sku: product.sku,
      quantity: item.quantity,
      unitPrice,
      costPrice,
      subtotal: unitPrice * item.quantity,
    };
  });

  const subtotal = resolved.reduce((sum, item) => sum + item.subtotal, 0);
  return { items: resolved, subtotal };
}

async function mustGetBooking(
  id: string,
  tx: Prisma.TransactionClient | typeof prisma = prisma,
): Promise<BookingRecord> {
  const booking = await tx.booking.findUnique({
    where: { id },
    include: BOOKING_INCLUDE,
  });
  if (!booking) throw Errors.notFound("Booking not found");
  return booking;
}

function assertNotTerminal(booking: BookingRecord): void {
  if (TERMINAL_STATUSES.has(booking.status)) {
    throw Errors.conflict("This booking can no longer be changed");
  }
}

async function hasCommittedStock(
  tx: Prisma.TransactionClient,
  bookingId: string,
): Promise<boolean> {
  const count = await tx.inventoryTransaction.count({
    where: {
      referenceType: "booking",
      referenceId: bookingId,
      type: "ORDER_COMMIT",
    },
  });
  return count > 0;
}

async function hasOutstandingCommittedStock(
  tx: Prisma.TransactionClient,
  bookingId: string,
): Promise<boolean> {
  const [committed, released] = await Promise.all([
    tx.inventoryTransaction.count({
      where: {
        referenceType: "booking",
        referenceId: bookingId,
        type: "ORDER_COMMIT",
      },
    }),
    tx.inventoryTransaction.count({
      where: {
        referenceType: "booking",
        referenceId: bookingId,
        type: "ORDER_RELEASE",
      },
    }),
  ]);
  return committed > released;
}

async function assertItemsEditable(
  tx: Prisma.TransactionClient,
  booking: BookingRecord,
): Promise<void> {
  if (booking.status !== "REVIEW_ORDER") {
    throw Errors.conflict(
      "Order items can only be edited during Review Order",
    );
  }
  if (await hasCommittedStock(tx, booking.id)) {
    throw Errors.conflict(
      "Items cannot be changed after stock has been committed",
    );
  }
}

function summarizeItems(items: Array<{ productName: string; quantity: number }>): string {
  if (items.length === 0) return "No items";
  return items.map((item) => `${item.productName} x${item.quantity}`).join(", ");
}

function assertBookingAccess(
  booking: BookingRecord,
  actor: BookingActor,
): void {
  if (actor.role === "AGENT") {
    if (!actor.agentId || booking.agentId !== actor.agentId) {
      throw Errors.forbidden("You can only access your own bookings");
    }
  }
  if (actor.role === "BRANCH" && booking.branchId !== actor.branchId) {
    throw Errors.forbidden("You can only access bookings for your branch");
  }
}

function assertAssignedActor(
  booking: BookingRecord,
  actor: BookingActor,
): void {
  if (actor.role !== "ADMIN" && actor.role !== "SUPER_ADMIN") return;
  if (actor.role === "SUPER_ADMIN") return;
  if (
    booking.assignedAdminId &&
    booking.assignedAdminId !== actor.id
  ) {
    throw Errors.forbidden(
      "Only the assigned admin can update this booking",
    );
  }
}

function assertStatusChangeAllowed(
  booking: BookingRecord,
  target: BookingStatus,
  actor: BookingActor,
): void {
  if (actor.role === "AGENT") {
    assertBookingAccess(booking, actor);
    if (
      booking.status !== "READY_FOR_DELIVERY" ||
      target !== "DELIVERED"
    ) {
      throw Errors.forbidden(
        "Agents can only mark ready-for-delivery bookings as delivered",
      );
    }
    return;
  }

  if (actor.role !== "ADMIN" && actor.role !== "SUPER_ADMIN") {
    throw Errors.forbidden("You cannot change this booking status");
  }
  if (target === "DELIVERED") {
    throw Errors.forbidden(
      "Only the assigned agent can confirm delivery for this booking",
    );
  }
  if (target === "COMPLETED") {
    if (booking.status !== "DELIVERED") {
      throw Errors.forbidden(
        "Agent delivery must be confirmed before the booking can be completed",
      );
    }
  } else {
    assertAssignedActor(booking, actor);
  }
}

async function resolveAdmin(
  tx: Prisma.TransactionClient,
  adminId: string,
): Promise<{ id: string; name: string }> {
  const admin = await tx.user.findUnique({
    where: { id: adminId },
    select: { id: true, name: true, role: true, status: true },
  });
  if (
    !admin ||
    admin.status !== "ACTIVE" ||
    !["ADMIN", "SUPER_ADMIN"].includes(admin.role)
  ) {
    throw Errors.badRequest("Select an active admin");
  }
  return { id: admin.id, name: admin.name };
}

function actorForInventory(actor: BookingActor): InventoryActor {
  return { id: actor.id, name: actor.name };
}

function bookingItemsForStock(booking: BookingRecord) {
  return booking.items
    .filter(
      (item): item is typeof item & { productId: string } =>
        item.productId !== null,
    )
    .map((item) => ({
      productId: item.productId,
      quantity: item.quantity,
    }));
}

export async function listBookings(
  query: ListBookingsQueryDto,
  actor: BookingActor,
): Promise<ListBookingsResult> {
  const where: Prisma.BookingWhereInput = {};

  if (query.search) {
    where.OR = [
      { reference: { contains: query.search, mode: "insensitive" } },
      { customerName: { contains: query.search, mode: "insensitive" } },
      { agentName: { contains: query.search, mode: "insensitive" } },
      { branchName: { contains: query.search, mode: "insensitive" } },
      { assignedAdminName: { contains: query.search, mode: "insensitive" } },
    ];
  }
  if (query.status) where.status = query.status;
  if (query.branchId) where.branchId = query.branchId;
  if (query.agentId) {
    // Admin UIs pass the agent's User id, while bookings store the public
    // AGT-… profile id. Accept either so agent detail pages show their history.
    const agentUser = await prisma.user.findUnique({
      where: { id: query.agentId },
      select: { agentId: true },
    });
    where.agentId = agentUser?.agentId
      ? { in: [query.agentId, agentUser.agentId] }
      : query.agentId;
  }
  if (query.customerId) where.customerId = query.customerId;
  if (query.assignedAdminId) where.assignedAdminId = query.assignedAdminId;
  if (query.assignment === "assigned") where.assignedAdminId = { not: null };
  if (query.assignment === "unassigned") where.assignedAdminId = null;
  if (query.dateFrom || query.dateTo) {
    where.bookingDate = {
      ...(query.dateFrom ? { gte: startOfDay(query.dateFrom) } : {}),
      ...(query.dateTo ? { lte: endOfDay(query.dateTo) } : {}),
    };
  }

  if (actor.role === "AGENT") {
    if (!actor.agentId) {
      throw Errors.forbidden("No agent profile is linked to this account");
    }
    where.agentId = actor.agentId;
  }
  if (actor.role === "BRANCH" && actor.branchId) {
    where.branchId = actor.branchId;
  }

  const orderBy: Prisma.BookingOrderByWithRelationInput = {
    [query.sortBy]: query.sortOrder,
  };

  const [bookings, total, statusGroups, totals, completedTotals] = await Promise.all([
    prisma.booking.findMany({
      where,
      include: BOOKING_INCLUDE,
      orderBy,
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
    }),
    prisma.booking.count({ where }),
    prisma.booking.groupBy({
      by: ["status"],
      where,
      _count: { _all: true },
    }),
    prisma.booking.aggregate({ where, _sum: { totalAmount: true } }),
    prisma.booking.aggregate({
      where: { ...where, status: "COMPLETED" },
      _sum: { totalAmount: true },
    }),
  ]);

  const countFor = (status: BookingStatus) =>
    statusGroups.find((group) => group.status === status)?._count._all ?? 0;
  const completed = countFor("COMPLETED");
  const cancelled = countFor("CANCELLED");
  const rejected = countFor("REJECTED");

  return {
    bookings: bookings.map(toBookingView),
    total,
    page: query.page,
    pageSize: query.pageSize,
    totalPages: Math.ceil(total / query.pageSize),
    summary: {
      total,
      pending: total - completed - cancelled - rejected,
      completed,
      cancelled,
      totalAmount: Number(totals._sum.totalAmount ?? 0),
      completedAmount: Number(completedTotals._sum.totalAmount ?? 0),
    },
  };
}

export async function getBookingById(
  id: string,
  actor: BookingActor,
): Promise<BookingView> {
  const booking = await mustGetBooking(id);
  assertBookingAccess(booking, actor);
  return toBookingView(booking);
}

export async function createBooking(
  input: CreateBookingDto,
  actor: BookingActor,
): Promise<BookingView> {
  if (actor.role === "AGENT" && !actor.agentId) {
    throw Errors.forbidden("No agent profile is linked to this account");
  }
  const agentId =
    actor.role === "AGENT" ? (actor.agentId ?? null) : input.agentId || null;
  const agentName = actor.role === "AGENT" ? actor.name : input.agentName;

  const settings = await getSettings();
  const bookingSettings = settings.booking;
  const inventorySettings = settings.inventory;
  const initialStatus: BookingStatus = bookingSettings.autoConfirm ? "CONFIRMED" : "PENDING";

  try {
    const booking = await prisma.$transaction(async (tx) => {
      const branch = await resolveBranch(
        tx,
        input.branchId ?? actor.branchId ?? undefined,
      );
      const { items, subtotal } = await buildItems(tx, input.items);
      if (input.discount > subtotal) {
        throw Errors.badRequest("Discount cannot exceed the subtotal");
      }

      const totalAmount = subtotal - input.discount;
      const depositPercent = bookingSettings.requireDeposit ? bookingSettings.depositPercent : null;
      const depositRequired =
        bookingSettings.requireDeposit && depositPercent !== null
          ? Number((totalAmount * (depositPercent / 100)).toFixed(2))
          : null;

      const created = await tx.booking.create({
        data: {
          reference: makeReference(),
          customerId: input.customerId || null,
          customerName: input.customerName,
          customerContact: input.customerContact || null,
          customerAddress: input.customerAddress || null,
          agentId,
          agentName,
          branchId: branch.id,
          branchName: branch.name,
          bookingDate: input.bookingDate,
          pickupDate: input.pickupDate,
          subtotal,
          discount: input.discount,
          totalAmount,
          depositPercent: depositPercent ?? undefined,
          depositRequired: depositRequired ?? undefined,
          notes: input.notes || null,
          status: initialStatus,
          items: {
            create: items.map((item) => ({
              productId: item.productId,
              productName: item.productName,
              sku: item.sku,
              quantity: item.quantity,
              unitPrice: item.unitPrice,
              costPrice: item.costPrice,
              subtotal: item.subtotal,
            })),
          },
          statusHistory: {
            create: {
              toStatus: initialStatus,
              label:
                initialStatus === "CONFIRMED"
                  ? `${createdActionLabel(actor.name)} (auto-confirmed)`
                  : createdActionLabel(actor.name),
              byName: actor.name,
            },
          },
        },
        include: BOOKING_INCLUDE,
      });

      // Reservations
      if (inventorySettings.enableReservations) {
        for (const item of items) {
          const product = await tx.product.findUnique({ where: { id: item.productId! } });
          if (!product) continue;
          const row = await ensureStockRow(tx, product.id, product.minimumStockLevel);
          if (row.currentStock - row.reservedStock < item.quantity) {
            throw Errors.conflict(`Insufficient available stock for ${product.name}`);
          }
          await tx.inventoryStock.update({
            where: { id: row.id },
            data: { reservedStock: { increment: item.quantity } },
          });
          await recordTransaction(tx, {
            productId: product.id,
            branchId: branch.id,
            type: "RESERVATION",
            quantity: item.quantity,
            previousStock: row.currentStock,
            newStock: row.currentStock,
            reason: `Reserved for booking ${created.reference}`,
            actor: { id: actor.id, name: actor.name },
            referenceType: "booking",
            referenceId: created.id,
          });
        }
      }

      // Auto-confirm commits stock
      if (initialStatus === "CONFIRMED" && items.length > 0) {
        const inventoryActor = { id: actor.id, name: actor.name };
        await (await import("../inventory/inventory.service.js")).commitOrderStockInTransaction(
          tx,
          "booking",
          created.id,
          { branchId: branch.id, items: items.map((i) => ({ productId: i.productId, quantity: i.quantity })) },
          inventoryActor,
        );
      }

      await recordAudit(
        {
          actorId: actor.id ?? null,
          actorName: actor.name,
          actorRole: actor.role ?? null,
          action: "Create",
          module: "Bookings",
          entityType: "Booking",
          entityId: created.id,
          description: `Created booking ${created.reference}`,
          newValues: {
            reference: created.reference,
            status: created.status,
            customerName: created.customerName,
            subtotal: Number(created.subtotal),
            discount: Number(created.discount),
            totalAmount: Number(created.totalAmount),
            items: created.items.map((item) => ({
              productName: item.productName,
              quantity: item.quantity,
              unitPrice: Number(item.unitPrice),
            })),
          },
        },
        tx,
      );

      return created;
    });

    // Refresh totals
    for (const item of (booking as any).items ?? []) {
      // no-op
    }

    const view = toBookingView(booking);
    void notifyAdmins({
      type: "ORDER_CREATED",
      title: `New agent order ${view.reference}`,
      description: `${view.customerName} placed an agent order.`,
      href: `/bookings/${view.id}`,
      dedupeKey: `booking-created:${view.id}`,
      payload: { kind: "booking", orderId: view.id, reference: view.reference },
    }).catch((error) => console.error("Failed to notify admins of new booking:", error));

    return view;
  } catch (error) {
    if (
      error instanceof PrismaNamespace.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      throw Errors.conflict("A booking with that reference already exists");
    }
    throw error;
  }
}

export async function updateBooking(
  id: string,
  input: UpdateBookingDto,
  actor: BookingActor,
): Promise<BookingView> {
  const existing = await mustGetBooking(id);
  assertNotTerminal(existing);

  const updated = await prisma.$transaction(async (tx) => {
    const booking = await mustGetBooking(id, tx);
    assertNotTerminal(booking);
    assertAssignedActor(booking, actor);
    if (booking.status !== "REVIEW_ORDER") {
      throw Errors.conflict("Orders can only be edited during Review Order");
    }

    let itemsUpdate: Prisma.BookingItemCreateWithoutBookingInput[] | undefined;
    let subtotal = Number(booking.subtotal);
    const previousItemsSummary = summarizeItems(
      booking.items.map((item) => ({ productName: item.productName, quantity: item.quantity })),
    );

    if (input.items) {
      await assertItemsEditable(tx, booking);
      const built = await buildItems(tx, input.items);
      itemsUpdate = built.items;
      subtotal = built.subtotal;
    }

    if (input.branchId && input.branchId !== booking.branchId) {
      if (
        STOCK_COMMITTED_STATUSES.has(booking.status) ||
        (await hasCommittedStock(tx, booking.id))
      ) {
        throw Errors.conflict(
          "Branch cannot be changed after stock has been committed",
        );
      }
    }

    const branch = input.branchId
      ? await resolveBranch(tx, input.branchId)
      : null;
    const nextBookingDate = input.bookingDate ?? booking.bookingDate;
    const nextPickupDate = input.pickupDate ?? booking.pickupDate;
    if (nextPickupDate < nextBookingDate) {
      throw Errors.badRequest("Pickup date cannot be before the booking date");
    }
    let discount = input.discount ?? Number(booking.discount);
    if (discount > subtotal) {
      // When items are edited, cap existing discount to the new subtotal.
      discount = itemsUpdate ? subtotal : discount;
      if (discount > subtotal) {
        throw Errors.badRequest("Discount cannot exceed the subtotal");
      }
    }

    if (itemsUpdate) {
      await tx.bookingItem.deleteMany({ where: { bookingId: id } });
    }

    const updatedBooking = await tx.booking.update({
      where: { id },
      data: {
        ...(input.customerId !== undefined
          ? { customerId: input.customerId || null }
          : {}),
        ...(input.customerName !== undefined
          ? { customerName: input.customerName }
          : {}),
        ...(input.customerContact !== undefined
          ? { customerContact: input.customerContact || null }
          : {}),
        ...(input.customerAddress !== undefined
          ? { customerAddress: input.customerAddress || null }
          : {}),
        ...(input.agentId !== undefined
          ? { agentId: input.agentId || null }
          : {}),
        ...(input.agentName !== undefined ? { agentName: input.agentName } : {}),
        ...(branch ? { branchId: branch.id, branchName: branch.name } : {}),
        ...(input.bookingDate !== undefined
          ? { bookingDate: input.bookingDate }
          : {}),
        ...(input.pickupDate !== undefined
          ? { pickupDate: input.pickupDate }
          : {}),
        ...(input.notes !== undefined ? { notes: input.notes || null } : {}),
        ...(itemsUpdate
          ? {
              subtotal,
              discount,
              totalAmount: subtotal - discount,
              items: { create: itemsUpdate },
            }
          : input.discount !== undefined
            ? {
                discount,
                totalAmount: subtotal - discount,
              }
            : {}),
        statusHistory: {
          create: {
            fromStatus: booking.status,
            toStatus: booking.status,
            label: itemsUpdate
              ? `Order edited by ${actor.name}. Items: ${previousItemsSummary} -> ${summarizeItems(itemsUpdate.map((item) => ({ productName: String(item.productName), quantity: Number(item.quantity) })))}. Total: ${Number(booking.totalAmount).toFixed(2)} -> ${(subtotal - discount).toFixed(2)}.`
              : updatedActionLabel(actor.name),
            byName: actor.name,
          },
        },
      },
      include: BOOKING_INCLUDE,
    });

    await recordAudit(
      {
        actorId: actor.id ?? null,
        actorName: actor.name,
        actorRole: actor.role ?? null,
        action: "Update",
        module: "Bookings",
        entityType: "Booking",
        entityId: id,
        description: `Edited booking ${updatedBooking.reference}`,
        previousValues: {
          itemsSummary: previousItemsSummary,
          subtotal: Number(booking.subtotal),
          discount: Number(booking.discount),
          totalAmount: Number(booking.totalAmount),
        },
        newValues: {
          itemsSummary: summarizeItems(
            updatedBooking.items.map((item) => ({
              productName: item.productName,
              quantity: item.quantity,
            })),
          ),
          subtotal: Number(updatedBooking.subtotal),
          discount: Number(updatedBooking.discount),
          totalAmount: Number(updatedBooking.totalAmount),
        },
      },
      tx,
    );

    return updatedBooking;
  });

  return toBookingView(updated);
}

export async function deleteBooking(
  id: string,
  actor: BookingActor,
): Promise<void> {
  await prisma.$transaction(async (tx) => {
    const booking = await mustGetBooking(id, tx);
    if (booking.assignedAdminId && booking.assignedAdminId !== actor.id) {
      throw Errors.forbidden("Only the assigned admin can delete this booking");
    }
    if (await hasOutstandingCommittedStock(tx, booking.id)) {
      throw Errors.conflict(
        "Cancel the booking and release stock before deleting it",
      );
    }
    await tx.booking.delete({ where: { id } });
  });
}

export async function bulkDeleteBookings(
  input: BulkDeleteBookingsDto,
  actor: BookingActor,
): Promise<{ deleted: number }> {
  if (actor.role !== "SUPER_ADMIN") {
    throw Errors.forbidden("Only the system admin can bulk delete bookings");
  }

  const ids = input.all
    ? (
        await prisma.booking.findMany({
          select: { id: true },
        })
      ).map((b) => b.id)
    : Array.from(new Set(input.ids ?? []));

  if (ids.length === 0) return { deleted: 0 };

  for (const id of ids) {
    const has = await prisma.$transaction(async (tx) => hasOutstandingCommittedStock(tx, id));
    if (has) {
      const b = await prisma.booking.findUnique({ where: { id }, select: { reference: true } });
      throw Errors.conflict(
        `Booking ${b?.reference ?? id} has committed stock. Cancel/release stock before deleting.`,
      );
    }
  }

  const result = await prisma.booking.deleteMany({ where: { id: { in: ids } } });
  return { deleted: result.count };
}

export async function updateBookingStatus(
  id: string,
  input: UpdateBookingStatusDto,
  actor: BookingActor,
): Promise<BookingView> {
  const settings = await getSettings();
  const updated = await prisma.$transaction(async (tx) => {
    const booking = await mustGetBooking(id, tx);
    assertBookingAccess(booking, actor);
    assertStatusChangeAllowed(booking, input.status, actor);

    // Cancellation policy enforcement for agents.
    if (input.status === "CANCELLED" && actor.role === "AGENT") {
      if (!settings.booking.allowCancellation) {
        throw Errors.conflict("Cancellations are currently disabled");
      }
      const windowMs = settings.booking.cancellationWindowHours * 60 * 60 * 1000;
      if (Date.now() - booking.createdAt.getTime() > windowMs) {
        throw Errors.conflict("Cancellation window has expired");
      }
    }

    // Deposit gate for confirmation.
    if (input.status === "CONFIRMED" && settings.booking.requireDeposit) {
      const required = Number(booking.depositRequired ?? 0);
      const paid = Number(booking.depositPaid ?? 0);
      if (paid < required) {
        throw Errors.conflict("Deposit must be paid before confirmation");
      }
    }

    if (booking.status === input.status) {
      throw Errors.badRequest(
        `Booking is already ${statusLabel(input.status).toLowerCase()}`,
      );
    }
    if (input.status === "ASSIGNED") {
      throw Errors.badRequest("Use the assignment endpoint to assign a booking");
    }
    if (!ALLOWED_TRANSITIONS[booking.status].includes(input.status)) {
      throw Errors.conflict(
        `Cannot change a ${statusLabel(booking.status).toLowerCase()} booking to ${statusLabel(input.status).toLowerCase()}`,
      );
    }

    const items = bookingItemsForStock(booking);
    const inventoryActor = actorForInventory(actor);

    if (input.status === "CONFIRMED" || input.status === "COMPLETED") {
      if (items.length > 0) {
        await commitOrderStockInTransaction(
          tx,
          "booking",
          booking.id,
          { branchId: booking.branchId, items },
          inventoryActor,
        );
      }
    }

    if (input.status === "CANCELLED" || input.status === "REJECTED") {
      if (items.length > 0) {
        await releaseOrderStockInTransaction(
          tx,
          "booking",
          booking.id,
          { branchId: booking.branchId, items },
          inventoryActor,
        );
      }
    }

    const isReturnToReview =
      booking.status === "PROCESSING" && input.status === "REVIEW_ORDER";
    const roleLabel = actor.role ? actor.role.replaceAll("_", " ").toLowerCase() : "user";
    const actorLabel = `${actor.name} (${roleLabel})`;

    const updatedBooking = await tx.booking.update({
      where: { id },
      data: {
        status: input.status,
        statusHistory: {
          create: {
            fromStatus: booking.status,
            toStatus: input.status,
            label: withHistoryNote(
              isReturnToReview
                ? `${actorLabel} returned the order to Review Order`
                : statusActionLabel(input.status, actorLabel),
              input.note,
            ),
            byName: actor.name,
          },
        },
      },
      include: BOOKING_INCLUDE,
    });

    await recordAudit(
      {
        actorId: actor.id ?? null,
        actorName: actor.name,
        actorRole: actor.role ?? null,
        action: isReturnToReview ? "Return to Review" : "Status Change",
        module: "Bookings",
        entityType: "Booking",
        entityId: id,
        description: `Changed booking ${updatedBooking.reference} from ${booking.status} to ${input.status}`,
        previousValues: { status: booking.status },
        newValues: { status: input.status, note: input.note ?? null },
      },
      tx,
    );

    return updatedBooking;
  });

  const view = toBookingView(updated);

  // Notify relevant users of status changes (best-effort).
  void (async () => {
    const title = `Booking ${view.reference} status updated`;
    const description = `${actor.name} changed status to ${statusLabel(input.status)}.`;
    const href = `/bookings/${view.id}`;
    const dedupeKey = `booking-status:${view.id}:${input.status}:${view.updatedAt.toISOString()}`;
    const recipients = new Set<string>();
    if (view.agentId) recipients.add(view.agentId);
    // notify assigned admin if actor is not them? include assigned admin too
    if (view.assignedAdminId) recipients.add(view.assignedAdminId);
    // notify admins for key milestones
    const notifyAdminStatuses = new Set(["DELIVERED","COMPLETED","CANCELLED","REJECTED","READY_FOR_DELIVERY"]);
    const tasks: Promise<unknown>[] = [];
    for (const recipientId of recipients) {
      if (recipientId === actor.id) continue;
      tasks.push(createNotification({ recipientId, type: "ORDER_STATUS", title, description, href, dedupeKey: `${dedupeKey}:${recipientId}`, payload: { kind: "booking", orderId: view.id, status: input.status } }));
    }
    if (notifyAdminStatuses.has(input.status)) {
      tasks.push(notifyAdmins({ type: "ORDER_STATUS", title, description, href, dedupeKey: `${dedupeKey}:admins`, payload: { kind: "booking", orderId: view.id, status: input.status } }));
    }
    await Promise.all(tasks);
  })().catch((error) => console.error("Failed to send booking status notifications:", error));

  return view;
}

export async function assignBooking(
  id: string,
  input: AssignBookingDto,
  actor: BookingActor,
): Promise<BookingView> {
  if (actor.role !== "SUPER_ADMIN") {
    throw Errors.forbidden("Only the system admin can assign or reassign bookings");
  }

  const updated = await prisma.$transaction(async (tx) => {
    const booking = await mustGetBooking(id, tx);
    assertNotTerminal(booking);
    if (booking.status === "PENDING") {
      throw Errors.conflict("Booking must be accepted before it can be assigned");
    }
    const admin = await resolveAdmin(tx, input.adminId);
    const isReassign = Boolean(booking.assignedAdminId);
    if (isReassign && booking.status !== "ASSIGNED") {
      throw Errors.conflict(
        "Only bookings in Assigned stage (awaiting admin acceptance) can be reassigned",
      );
    }
    const nextStatus =
      booking.status === "ACCEPTED" ? "ASSIGNED" : booking.status;

    const updatedBooking = await tx.booking.update({
      where: { id },
      data: {
        assignedAdminId: admin.id,
        assignedAdminName: admin.name,
        assignedById: actor.id,
        assignedByName: actor.name,
        assignmentDate: new Date(),
        status: nextStatus,
        statusHistory: {
          create: {
            fromStatus: booking.status,
            toStatus: nextStatus,
            label: withHistoryNote(
              assignmentActionLabel(actor.name, admin.name, isReassign),
              input.note,
            ),
            byName: actor.name,
          },
        },
      },
      include: BOOKING_INCLUDE,
    });

    await recordAudit(
      {
        actorId: actor.id,
        actorName: actor.name,
        actorRole: actor.role,
        action: isReassign ? "Reassign" : "Assign",
        module: "Bookings",
        entityType: "Booking",
        entityId: id,
        description: `${isReassign ? "Reassigned" : "Assigned"} booking ${updatedBooking.reference} to ${admin.name}`,
        previousValues: {
          assignedAdminId: booking.assignedAdminId,
          assignedAdminName: booking.assignedAdminName,
          status: booking.status,
        },
        newValues: {
          assignedAdminId: admin.id,
          assignedAdminName: admin.name,
          status: nextStatus,
        },
      },
      tx,
    );

    return updatedBooking;
  });

  const view = toBookingView(updated);
  void createNotification({
    recipientId: input.adminId,
    type: "ORDER_ASSIGNED",
    title: `Agent order assigned: ${view.reference}`,
    description: `${actor.name} assigned this order to you.`,
    href: `/bookings/${view.id}`,
    dedupeKey: `booking-assigned:${view.id}:${input.adminId}:${view.assignmentDate ?? ""}`,
    payload: { kind: "booking", orderId: view.id, reference: view.reference, assignedBy: actor.name },
  }).catch((error) => console.error("Failed to notify admin of booking assignment:", error));

  return view;
}

export async function unassignBooking(
  id: string,
  actor: BookingActor,
): Promise<BookingView> {
  if (actor.role !== "SUPER_ADMIN") {
    throw Errors.forbidden("Only the system admin can assign or reassign bookings");
  }

  const updated = await prisma.$transaction(async (tx) => {
    const booking = await mustGetBooking(id, tx);
    assertNotTerminal(booking);
    if (!booking.assignedAdminId) {
      throw Errors.conflict("Booking is not assigned");
    }
    if (booking.status !== "ASSIGNED" && booking.status !== "ADMIN_ACCEPTED") {
      throw Errors.conflict(
        "Only assigned or admin-accepted bookings can be unassigned",
      );
    }
    const nextStatus = "ACCEPTED";

    return tx.booking.update({
      where: { id },
      data: {
        assignedAdminId: null,
        assignedAdminName: null,
        assignedById: null,
        assignedByName: null,
        assignmentDate: null,
        status: nextStatus,
        statusHistory: {
          create: {
            fromStatus: booking.status,
            toStatus: nextStatus,
            label: unassignedActionLabel(actor.name),
            byName: actor.name,
          },
        },
      },
      include: BOOKING_INCLUDE,
    });
  });

  return toBookingView(updated);
}

export async function recordBookingDeposit(
  id: string,
  amount: number,
  reference: string | undefined,
  actor: BookingActor,
): Promise<BookingView> {
  const updated = await prisma.$transaction(async (tx) => {
    const booking = await mustGetBooking(id, tx);
    assertBookingAccess(booking, actor);
    assertAssignedActor(booking, actor);
    if (actor.role !== "ADMIN" && actor.role !== "SUPER_ADMIN" && actor.role !== "BRANCH") {
      throw Errors.forbidden("Not allowed");
    }
    const newPaid = Number(booking.depositPaid ?? 0) + amount;
    const row = await tx.booking.update({
      where: { id },
      data: {
        depositPaid: newPaid,
        depositPaidAt: new Date(),
        depositReference: reference ?? booking.depositReference,
      },
      include: BOOKING_INCLUDE,
    });
    await recordAudit(
      {
        actorId: actor.id ?? null,
        actorName: actor.name,
        actorRole: actor.role ?? null,
        action: "Update",
        module: "Bookings",
        entityType: "Booking",
        entityId: id,
        description: `Recorded deposit of ${amount} for booking ${booking.reference}`,
        previousValues: { depositPaid: Number(booking.depositPaid ?? 0) },
        newValues: { depositPaid: newPaid, depositReference: reference ?? booking.depositReference },
      },
      tx,
    );
    return row;
  });
  return toBookingView(updated);
}

export async function applyBookingDiscount(
  id: string,
  input: ApplyBookingDiscountDto,
  actor: BookingActor,
): Promise<BookingView> {
  const updated = await prisma.$transaction(async (tx) => {
    const booking = await mustGetBooking(id, tx);
    assertNotTerminal(booking);
    assertAssignedActor(booking, actor);
    if (booking.status !== "REVIEW_ORDER") {
      throw Errors.conflict("Orders can only be edited during Review Order");
    }
    if (booking.status !== "REVIEW_ORDER") {
      throw Errors.conflict(
        "Discount can only be changed when the booking is under Review Order",
      );
    }
    const subtotal = Number(booking.subtotal);
    if (input.discount > subtotal) {
      throw Errors.badRequest("Discount cannot exceed the subtotal");
    }

    const updatedBooking = await tx.booking.update({
      where: { id },
      data: {
        discount: input.discount,
        totalAmount: subtotal - input.discount,
        statusHistory: {
          create: {
            fromStatus: booking.status,
            toStatus: booking.status,
            label: withHistoryNote(
              discountActionLabel(actor.name, input.discount),
              input.note,
            ),
            byName: actor.name,
          },
        },
      },
      include: BOOKING_INCLUDE,
    });

    await recordAudit(
      {
        actorId: actor.id ?? null,
        actorName: actor.name,
        actorRole: actor.role ?? null,
        action: "Discount",
        module: "Bookings",
        entityType: "Booking",
        entityId: id,
        description: `Updated discount for booking ${updatedBooking.reference}`,
        previousValues: {
          discount: Number(booking.discount),
          totalAmount: Number(booking.totalAmount),
        },
        newValues: {
          discount: input.discount,
          totalAmount: subtotal - input.discount,
          note: input.note ?? null,
        },
      },
      tx,
    );

    return updatedBooking;
  });

  return toBookingView(updated);
}
