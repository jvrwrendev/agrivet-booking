import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  CalendarDays,
  CheckCircle2,
  Clock3,
  History,
  MapPin,
  Package,
  PhilippinePeso,
  Phone,
  ReceiptText,
  RefreshCw,
  ShieldAlert,
  Tag,
  Trash2,
  Truck,
  User,
  UserCheck,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Breadcrumb } from "@/components/ui/breadcrumb";
import { StatusBadge } from "@/components/common/StatusBadge";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { NotFound } from "@/components/common/NotFound";
import { ErrorState } from "@/components/common/ErrorState";
import { StatisticsCard } from "@/components/common/StatisticsCard";
import { EmptyState } from "@/components/common/EmptyState";

import { useBookingsStore } from "../hooks/useBookingsStore";
import { useBookingLookups } from "../hooks/useBookingLookups";
import { AssignmentDialog } from "../components/AssignmentDialog";
import { deleteBooking as deleteBookingRequest } from "../services/bookings.service";
import { useProductsStore } from "@/features/products/hooks/useProductsStore";
import { ApiError } from "@/lib/api-client";
import { formatCurrency, formatDate, formatDateTime } from "@/lib/utils";
import { getStatusVariant, humanize } from "@/lib/status";
import { usePermissions } from "@/hooks/usePermissions";
import { useAuth } from "@/hooks/useAuth";
import { BOOKING_STATUS_FLOW, TERMINAL_STATUSES } from "@/types/booking";
import type { Booking, BookingStatus } from "@/types/booking";

interface ActionButton {
  label: string;
  onClick: () => void;
  variant?: "default" | "outline" | "destructive";
  icon?: React.ComponentType<{ className?: string }>;
}

const STEPPER_FLOW: BookingStatus[] = BOOKING_STATUS_FLOW;

export function BookingDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { getBooking, loadBooking, removeBooking, loading, error, setStatus, assignBooking, reassignBooking } = useBookingsStore();
  const { can, role, isSuperAdmin } = usePermissions();
  const isAdminUser = role === "ADMIN" || role === "SUPER_ADMIN";
  const { user } = useAuth();
  const { admins } = useBookingLookups(isAdminUser);
  const { products } = useProductsStore();

  const booking = id ? getBooking(id) : undefined;
  const [assignmentOpen, setAssignmentOpen] = useState(false);
  const [rejectOpen, setRejectOpen] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [loadAttempted, setLoadAttempted] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    if (!id || getBooking(id)) {
      setLoadAttempted(true);
      return;
    }
    let cancelled = false;
    setLoadError(null);
    void loadBooking(id)
      .then((result) => {
        if (!cancelled && !result) setLoadError("Could not load booking. Please try again.");
      })
      .finally(() => {
        if (!cancelled) setLoadAttempted(true);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, loadBooking]);

  const productImageById = useMemo(() => {
    const map = new Map<string, string | undefined>();
    for (const p of products) map.set(p.id, p.image);
    return map;
  }, [products]);

  if (!booking) {
    const waiting = loading || !loadAttempted;
    const displayError = loadError ?? error;
    return (
      <div className="space-y-4">
        <Button asChild variant="ghost" size="sm" className="-ml-2">
          <Link to="/bookings"><ArrowLeft className="h-4 w-4" aria-hidden />Back to bookings</Link>
        </Button>
        {waiting ? <BookingDetailSkeleton /> : displayError ? (
          <ErrorState
            title="Could not load booking"
            message={displayError}
            onRetry={() => {
              setLoadError(null);
              setLoadAttempted(false);
              if (id) {
                void loadBooking(id)
                  .then((result) => {
                    if (!result) setLoadError("Could not load booking. Please try again.");
                  })
                  .finally(() => setLoadAttempted(true));
              }
            }}
          />
        ) : (
          <NotFound title="Booking not found" message="The booking you are looking for does not exist." backHref="/bookings" backLabel="Back to bookings" />
        )}
      </div>
    );
  }

  const timeline = buildTimeline(booking);
  const canUpdate = can("bookings.update");
  const isAssignedToMe = !!user?.id && booking.assignedAdminId === user.id;
  const canProcessBooking = isAssignedToMe;
  const isTerminal = TERMINAL_STATUSES.includes(booking.status);

  const actionButtons = buildActionButtons(booking, { canProcess: canUpdate && canProcessBooking }, {
    onAccept: () => void setStatus(booking.id, "admin_accepted"),
    onReview: () => void setStatus(booking.id, "review_order"),
    onProcess: () => void setStatus(booking.id, "processing"),
    onReady: () => void setStatus(booking.id, "ready"),
    onReadyForDelivery: () => void setStatus(booking.id, "ready_for_delivery"),
  });

  const canDelete = can("bookings.delete") && ["pending", "accepted", "assigned", "admin_accepted", "cancelled", "rejected"].includes(booking.status);

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await deleteBookingRequest(booking.id);
      removeBooking(booking.id);
      toast.success("Booking deleted", { description: `${booking.reference} was removed.` });
      navigate("/bookings");
    } catch (err) {
      toast.error("Could not delete booking", {
        description: err instanceof ApiError ? err.message : "The booking was not deleted. Please try again.",
      });
    } finally {
      setDeleting(false);
      setDeleteOpen(false);
    }
  };

  return (
    <div className="space-y-5">
      <Breadcrumb items={[{ label: "Operations" }, { label: "Bookings", href: "/bookings" }, { label: booking.reference }]} />

      <div className="flex flex-col gap-4 rounded-xl border bg-card p-4 sm:p-5 lg:flex-row lg:items-start lg:justify-between">
        <div className="space-y-3">
          <Button variant="ghost" size="sm" className="-ml-3 h-8 px-2" onClick={() => navigate("/bookings")}>
            <ArrowLeft className="h-4 w-4" aria-hidden />
            Back
          </Button>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-semibold tracking-tight text-foreground">{booking.reference}</h1>
            <StatusBadge variant={getStatusVariant(booking.status)} label={humanize(booking.status)} />
          </div>
          <p className="text-sm text-muted-foreground">
            {booking.customerName} · {booking.branchName} · Booked {formatDate(booking.bookingDate)}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 lg:justify-end">
          {actionButtons.map((btn) => (
            <Button key={btn.label} size="sm" variant={btn.variant ?? "default"} onClick={btn.onClick}>
              {btn.icon ? <btn.icon className="h-4 w-4" aria-hidden /> : null}
              {btn.label}
            </Button>
          ))}
          {isAdminUser && !isTerminal && booking.status === "pending" && (
            <>
              <Button size="sm" onClick={() => void setStatus(booking.id, "accepted")}><CheckCircle2 className="h-4 w-4" aria-hidden />Accept</Button>
              <Button size="sm" variant="destructive" onClick={() => setRejectOpen(true)}><XCircle className="h-4 w-4" aria-hidden />Reject</Button>
            </>
          )}
          {canUpdate && !isTerminal && (isSuperAdmin || isAssignedToMe) && (
            <Button size="sm" variant="outline" onClick={() => setCancelOpen(true)}><XCircle className="h-4 w-4" aria-hidden />Cancel</Button>
          )}
          {isSuperAdmin && !isTerminal && booking.status === "accepted" && !booking.assignedAdminId && (
            <Button size="sm" onClick={() => setAssignmentOpen(true)}><UserCheck className="h-4 w-4" aria-hidden />Assign Booking</Button>
          )}
          {isSuperAdmin && booking.status === "assigned" && !!booking.assignedAdminId && (
            <Button size="sm" variant="outline" onClick={() => setAssignmentOpen(true)}><RefreshCw className="h-4 w-4" aria-hidden />Re-Assign</Button>
          )}
          {canDelete && (
            <Button size="sm" variant="destructive" onClick={() => setDeleteOpen(true)} disabled={deleting}>
              <Trash2 className="h-4 w-4" aria-hidden />
              {deleting ? "Deleting..." : "Delete"}
            </Button>
          )}
        </div>
      </div>

      {booking.status === "assigned" && booking.assignedAdminName && (
        <div className="flex items-start gap-2 rounded-lg border bg-muted/30 px-3 py-2 text-sm text-muted-foreground">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          <div>
            Assigned to <span className="font-medium text-foreground">{booking.assignedAdminName}</span>. Awaiting acceptance by the assigned admin.
          </div>
        </div>
      )}
      {booking.assignedAdminId && !isAssignedToMe && !isTerminal && booking.status !== "assigned" && (
        <div className="flex items-start gap-2 rounded-lg border bg-muted/30 px-3 py-2 text-sm text-muted-foreground">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          <div>
            This booking is assigned to <span className="font-medium text-foreground">{booking.assignedAdminName}</span>. You can view its details but cannot process it.
          </div>
        </div>
      )}

      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <StatisticsCard label="Total Items" value={booking.totalQuantity} icon={<Package className="h-4 w-4" aria-hidden />} />
        <StatisticsCard label="Subtotal" value={formatCurrency(booking.subtotal)} icon={<ReceiptText className="h-4 w-4" aria-hidden />} />
        <StatisticsCard label="Discounts" value={formatCurrency(booking.discount)} icon={<Tag className="h-4 w-4" aria-hidden />} />
        <StatisticsCard label="Total Amount" value={formatCurrency(booking.totalAmount)} icon={<PhilippinePeso className="h-4 w-4" aria-hidden />} />
      </div>

      <BookingProgressStepper status={booking.status} />

      <div className="grid gap-4 lg:grid-cols-[65fr_35fr]">
        <div className="space-y-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Booked Products</CardTitle>
            </CardHeader>
            <CardContent className="pt-0">
              {booking.items.length === 0 ? (
                <EmptyState title="No items" description="This booking has no product items." className="py-8" />
              ) : (
                <>
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead scope="col">Product</TableHead>
                          <TableHead scope="col">SKU</TableHead>
                          <TableHead scope="col" className="text-right">Qty</TableHead>
                          <TableHead scope="col" className="text-right">Unit Price</TableHead>
                          <TableHead scope="col" className="text-right">Subtotal</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {booking.items.map((item) => {
                          const image = productImageById.get(item.productId);
                          return (
                            <TableRow key={item.id}>
                              <TableCell>
                                <div className="flex items-center gap-3">
                                  <div className="h-10 w-10 shrink-0 overflow-hidden rounded-md border bg-muted/40">
                                    {image ? (
                                      <img src={image} alt="" className="h-full w-full object-cover" loading="lazy" />
                                    ) : (
                                      <div className="flex h-full w-full items-center justify-center text-muted-foreground">
                                        <Package className="h-4 w-4" aria-hidden />
                                      </div>
                                    )}
                                  </div>
                                  <span className="font-medium text-foreground">{item.productName}</span>
                                </div>
                              </TableCell>
                              <TableCell className="text-muted-foreground">{item.sku || "—"}</TableCell>
                              <TableCell className="text-right tabular-nums">{item.quantity}</TableCell>
                              <TableCell className="text-right tabular-nums">{formatCurrency(item.unitPrice)}</TableCell>
                              <TableCell className="text-right tabular-nums font-medium">{formatCurrency(item.subtotal)}</TableCell>
                            </TableRow>
                          );
                        })}
                      </TableBody>
                    </Table>
                  </div>
                  <div className="mt-4 flex justify-end">
                    <div className="w-full max-w-xs space-y-2 rounded-lg border bg-muted/20 p-3 text-sm">
                      <SummaryLine label="Subtotal" value={formatCurrency(booking.subtotal)} />
                      <SummaryLine label="Discounts" value={`-${formatCurrency(booking.discount)}`} />
                      <div className="border-t pt-2">
                        <div className="flex items-center justify-between font-semibold text-foreground">
                          <span>Total Amount</span>
                          <span className="text-primary-dark tabular-nums">{formatCurrency(booking.totalAmount)}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <History className="h-4 w-4 text-muted-foreground" aria-hidden />
                Activity Log
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-0">
              {timeline.length === 0 ? (
                <EmptyState title="No activity yet" description="Booking activity will appear here." className="py-8" />
              ) : (
                <ol className="space-y-4">
                  {timeline.map((event, idx) => (
                    <li key={event.id} className="relative flex gap-3">
                      <div className="flex flex-col items-center">
                        <span className={`mt-1 h-2.5 w-2.5 rounded-full ${event.active ? "bg-primary" : "bg-border"}`} />
                        {idx < timeline.length - 1 ? <span className="mt-1 w-px flex-1 bg-border" /> : null}
                      </div>
                      <div className="min-w-0 flex-1 pb-1">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="text-sm font-medium text-foreground">{event.title}</p>
                          <span className="text-xs text-muted-foreground">{event.timestamp || "—"}</span>
                        </div>
                        {event.description ? <p className="mt-0.5 text-xs text-muted-foreground">{event.description}</p> : null}
                        <p className="mt-0.5 text-xs text-muted-foreground">By {event.by || "System"}</p>
                      </div>
                    </li>
                  ))}
                </ol>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="space-y-4">
          <InfoCard title="Customer Information" icon={<User className="h-4 w-4 text-muted-foreground" aria-hidden />}>
            <InfoRow icon={<User className="h-4 w-4" aria-hidden />} label="Name" value={booking.customerName} />
            <InfoRow icon={<Phone className="h-4 w-4" aria-hidden />} label="Contact" value={booking.customerContact || "No contact number"} />
            <InfoRow icon={<MapPin className="h-4 w-4" aria-hidden />} label="Address" value={booking.customerAddress || "No address provided"} />
          </InfoCard>

          <InfoCard title="Agent Information" icon={<UserCheck className="h-4 w-4 text-muted-foreground" aria-hidden />}>
            <InfoRow icon={<User className="h-4 w-4" aria-hidden />} label="Agent" value={booking.agentName} />
            <InfoRow icon={<UserCheck className="h-4 w-4" aria-hidden />} label="Agent ID" value={booking.agentId || "Not recorded"} />
          </InfoCard>

          <InfoCard title="Booking Information" icon={<CalendarDays className="h-4 w-4 text-muted-foreground" aria-hidden />}>
            <InfoRow icon={<CalendarDays className="h-4 w-4" aria-hidden />} label="Booking date" value={formatDate(booking.bookingDate)} />
            <InfoRow icon={<Truck className="h-4 w-4" aria-hidden />} label="Pickup date" value={formatDate(booking.pickupDate)} />
            <InfoRow icon={<UserCheck className="h-4 w-4" aria-hidden />} label="Assigned admin" value={booking.assignedAdminName ?? "Unassigned"} />
            {booking.assignedByName ? (
              <InfoRow icon={<UserCheck className="h-4 w-4" aria-hidden />} label="Assigned by" value={booking.assignedByName} />
            ) : null}
            {booking.assignmentDate ? (
              <InfoRow icon={<Clock3 className="h-4 w-4" aria-hidden />} label="Assignment date" value={formatDateTime(booking.assignmentDate)} />
            ) : null}
            <InfoRow icon={<Clock3 className="h-4 w-4" aria-hidden />} label="Last updated" value={formatDateTime(booking.updatedAt)} />
            {booking.notes ? (
              <div className="rounded-md border bg-muted/20 p-3">
                <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Notes</p>
                <p className="mt-1 text-sm text-foreground">{booking.notes}</p>
              </div>
            ) : null}
          </InfoCard>
        </div>
      </div>

      <ConfirmDialog
        open={rejectOpen}
        onOpenChange={setRejectOpen}
        title="Reject this booking?"
        description={`This will reject booking ${booking.reference}. This action cannot be undone.`}
        confirmText="Reject"
        destructive
        onConfirm={() => {
          void setStatus(booking.id, "rejected");
          setRejectOpen(false);
        }}
      />

      <ConfirmDialog
        open={cancelOpen}
        onOpenChange={setCancelOpen}
        title="Cancel this booking?"
        description={`This will cancel booking ${booking.reference} and release any stock already committed to it. This action cannot be undone.`}
        confirmText="Cancel booking"
        destructive
        onConfirm={() => {
          void setStatus(booking.id, "cancelled");
          setCancelOpen(false);
        }}
      />

      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title="Delete this booking?"
        description={`This will permanently delete ${booking.reference}. Only bookings without outstanding committed stock can be deleted.`}
        confirmText={deleting ? "Deleting..." : "Delete booking"}
        destructive
        onConfirm={() => void handleDelete()}
      />

      {user &&
        isSuperAdmin &&
        !isTerminal &&
        ((booking.status === "accepted" && !booking.assignedAdminId) ||
          (booking.status === "assigned" && !!booking.assignedAdminId)) && (
          <AssignmentDialog
            open={assignmentOpen}
            onOpenChange={setAssignmentOpen}
            target={{
              reference: booking.reference,
              details: `${booking.customerName} · ${booking.branchName}`,
              assignedAdminId: booking.assignedAdminId,
              assignedAdminName: booking.assignedAdminName,
              assignedByName: booking.assignedByName,
              assignmentDate: booking.assignmentDate,
            }}
            admins={admins}
            currentUser={user}
            onAssign={(admin, by) => {
              if (booking.assignedAdminId) void reassignBooking(booking.id, admin, by);
              else void assignBooking(booking.id, admin, by);
            }}
          />
        )}
    </div>
  );
}

function BookingProgressStepper({ status }: { status: BookingStatus }) {
  const isTerminalOffFlow = status === "cancelled" || status === "rejected";
  const currentIdx = STEPPER_FLOW.indexOf(status);
  const completedIdx = status === "completed" ? STEPPER_FLOW.length - 1 : currentIdx;

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base">Booking Progress</CardTitle>
      </CardHeader>
      <CardContent className="pt-0">
        <div className="overflow-x-auto">
          <ol className="flex min-w-[720px] items-start gap-2">
            {STEPPER_FLOW.map((step, idx) => {
              const done = !isTerminalOffFlow && completedIdx >= idx;
              const current = !isTerminalOffFlow && currentIdx === idx;
              return (
                <li key={step} className="flex min-w-0 flex-1 flex-col items-center text-center">
                  <div className="flex w-full items-center">
                    <div className={`h-px flex-1 ${idx === 0 ? "bg-transparent" : done || current ? "bg-primary/40" : "bg-border"}`} />
                    <div className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border text-xs font-semibold ${done ? "border-primary bg-primary text-primary-foreground" : current ? "border-primary bg-primary-light text-primary-dark" : "border-border bg-card text-muted-foreground"}`}>
                      {done ? <CheckCircle2 className="h-4 w-4" aria-hidden /> : idx + 1}
                    </div>
                    <div className={`h-px flex-1 ${idx === STEPPER_FLOW.length - 1 ? "bg-transparent" : done ? "bg-primary/40" : "bg-border"}`} />
                  </div>
                  <span className={`mt-2 text-[11px] leading-tight ${current ? "font-semibold text-primary-dark" : done ? "text-foreground" : "text-muted-foreground"}`}>
                    {humanize(step)}
                  </span>
                </li>
              );
            })}
          </ol>
        </div>
        {isTerminalOffFlow ? (
          <div className="mt-3 rounded-md border border-destructive/20 bg-destructive/5 px-3 py-2 text-sm text-destructive">
            This booking is {humanize(status).toLowerCase()}.
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}

function InfoCard({ title, icon, children }: { title: string; icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base">{icon}{title}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 pt-0">{children}</CardContent>
    </Card>
  );
}

function InfoRow({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="flex items-start gap-3">
      <span className="mt-0.5 shrink-0 text-muted-foreground">{icon}</span>
      <div className="min-w-0">
        <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">{label}</p>
        <p className="text-sm text-foreground break-words">{value}</p>
      </div>
    </div>
  );
}

function SummaryLine({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-muted-foreground">{label}</span>
      <span className="font-medium tabular-nums text-foreground">{value}</span>
    </div>
  );
}

function buildActionButtons(
  booking: Booking,
  perms: { canProcess: boolean },
  handlers: { onAccept: () => void; onReview: () => void; onProcess: () => void; onReady: () => void; onReadyForDelivery: () => void },
): ActionButton[] {
  const buttons: ActionButton[] = [];
  if (!perms.canProcess) return buttons;
  switch (booking.status) {
    case "assigned":
      buttons.push({ label: "Accept Order", icon: CheckCircle2, onClick: handlers.onAccept });
      break;
    case "admin_accepted":
    case "confirmed":
      buttons.push({ label: "Review Order", icon: CheckCircle2, onClick: handlers.onReview });
      break;
    case "review_order":
      buttons.push({ label: "Process Order", icon: CheckCircle2, onClick: handlers.onProcess });
      break;
    case "processing":
      buttons.push({ label: "Mark as Ready", icon: CheckCircle2, onClick: handlers.onReady });
      break;
    case "ready":
      buttons.push({ label: "Ready for Delivery", icon: CheckCircle2, onClick: handlers.onReadyForDelivery });
      break;
    default:
      break;
  }
  return buttons;
}

function buildTimeline(booking: Booking) {
  if (booking.statusHistory && booking.statusHistory.length > 0) {
    return booking.statusHistory.map((entry, index) => ({
      id: entry.id,
      title: entry.label || humanize(entry.to),
      description: entry.from && entry.from !== entry.to ? `From ${humanize(entry.from)} to ${humanize(entry.to)}` : "",
      timestamp: formatDateTime(entry.timestamp),
      by: entry.by,
      active: index === booking.statusHistory!.length - 1 || entry.to === booking.status,
    }));
  }

  const sequence: BookingStatus[] = ["pending", "accepted", "assigned", "admin_accepted", "review_order", "processing", "ready", "ready_for_delivery", "completed"];
  const currentIdx = sequence.indexOf(booking.status);
  const events: { id: string; title: string; description: string; timestamp: string; by: string; active?: boolean }[] = [];

  events.push({ id: `${booking.id}-created`, title: "Booking Created", description: `${booking.reference} was placed by the customer.`, timestamp: formatDateTime(booking.createdAt), by: "System" });

  if (booking.assignmentDate || booking.assignedAdminName) {
    events.push({
      id: `${booking.id}-assigned`,
      title: `Assigned to ${booking.assignedAdminName ?? "Admin"}`,
      description: booking.assignedByName ? `Assigned by ${booking.assignedByName} for review and processing.` : "Booking was assigned to an admin for processing.",
      timestamp: booking.assignmentDate ? formatDateTime(booking.assignmentDate) : "",
      by: booking.assignedByName ?? "Super Admin",
      active: booking.status === "assigned",
    });
  }

  sequence.slice(1).forEach((status, idx) => {
    if (currentIdx < idx + 1 && status !== booking.status) return;
    const isCurrent = status === booking.status;
    events.push({
      id: `${booking.id}-${status}`,
      title: humanize(status),
      description: isCurrent ? `Booking is currently ${humanize(status).toLowerCase()}.` : "",
      timestamp: isCurrent ? formatDateTime(booking.createdAt) : "",
      by: isCurrent ? (booking.assignedAdminId ? "Admin" : "Super Admin") : "",
      active: isCurrent,
    });
  });

  if (booking.status === "cancelled") {
    events.push({ id: `${booking.id}-cancelled`, title: "Cancelled", description: "Booking was cancelled.", timestamp: formatDateTime(booking.createdAt), by: "Admin", active: true });
  }
  if (booking.status === "rejected") {
    events.push({ id: `${booking.id}-rejected`, title: "Rejected", description: "Booking was rejected.", timestamp: formatDateTime(booking.createdAt), by: "Admin", active: true });
  }
  return events;
}

function BookingDetailSkeleton() {
  return (
    <div className="space-y-5">
      <Skeleton className="h-28 w-full rounded-xl" />
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-24 rounded-xl" />)}
      </div>
      <Skeleton className="h-28 w-full rounded-xl" />
      <div className="grid gap-4 lg:grid-cols-[65fr_35fr]">
        <Skeleton className="h-96 rounded-xl" />
        <Skeleton className="h-96 rounded-xl" />
      </div>
    </div>
  );
}