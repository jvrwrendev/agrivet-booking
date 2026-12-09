import { useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  BadgePercent,
  CalendarDays,
  CheckCircle2,
  History,
  Package,
  Pencil,
  PhilippinePeso,
  ReceiptText,
  RefreshCw,
  ShieldAlert,
  Tag,
  User,
  UserCheck,
  XCircle,
} from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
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
import { StatisticsCard } from "@/components/common/StatisticsCard";
import { EmptyState } from "@/components/common/EmptyState";

import { useBookingsStore } from "@/features/bookings/hooks/useBookingsStore";
import { useCustomersStore } from "@/features/customers/hooks/useCustomersStore";
import { useAgentsStore } from "@/features/agents/hooks/useAgentsStore";
import { useBookingLookups } from "@/features/bookings/hooks/useBookingLookups";
import { AssignmentDialog } from "@/features/bookings/components/AssignmentDialog";
import { useProductsStore } from "@/features/products/hooks/useProductsStore";
import { DiscountDialog } from "../components/DiscountDialog";
import { EditOrderDialog } from "../components/EditOrderDialog";
import { bookingTimeline } from "../lib/orderHistory";
import { useAuth } from "@/hooks/useAuth";
import { usePermissions } from "@/hooks/usePermissions";
import { formatCurrency, formatDate, formatDateTime } from "@/lib/utils";
import { getStatusVariant, humanize } from "@/lib/status";
import { BOOKING_STATUS_FLOW, TERMINAL_STATUSES } from "@/types/booking";
import type { BookingStatus } from "@/types/booking";

interface PendingAction {
  target: BookingStatus;
  label: string;
}

const NEXT_ACTION: Record<string, { label: string; target: BookingStatus; confirm?: boolean }> = {
  assigned: { label: "Accept Order", target: "admin_accepted", confirm: true },
  admin_accepted: { label: "Review Order", target: "review_order" },
  confirmed: { label: "Review Order", target: "review_order" },
  review_order: { label: "Process Order", target: "processing" },
  processing: { label: "Mark as Ready", target: "ready" },
  ready: { label: "Ready for Delivery", target: "ready_for_delivery", confirm: true },
  delivered: { label: "Complete Order", target: "completed", confirm: true },
};

export function AgentOrderDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { getBooking, setStatus, assignBooking, reassignBooking, applyDiscount, updateOrder } = useBookingsStore();
  const { customers } = useCustomersStore();
  const { agents } = useAgentsStore();
  const { products } = useProductsStore();
  const { user } = useAuth();
  const { role, isSuperAdmin } = usePermissions();
  const isAdminUser = role === "ADMIN" || role === "SUPER_ADMIN";
  const { admins } = useBookingLookups(isAdminUser);
  const [pendingAction, setPendingAction] = useState<PendingAction | null>(null);
  const [assignmentOpen, setAssignmentOpen] = useState(false);
  const [rejectOpen, setRejectOpen] = useState(false);
  const [discountOpen, setDiscountOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);

  const booking = id ? getBooking(id) : undefined;

  const productImageById = useMemo(() => {
    const map = new Map<string, string | undefined>();
    for (const p of products) map.set(p.id, p.image);
    return map;
  }, [products]);

  if (!booking) {
    return (
      <div className="space-y-4">
        <Button asChild variant="ghost" size="sm" className="-ml-2">
          <Link to="/orders"><ArrowLeft className="h-4 w-4" aria-hidden />Back to orders</Link>
        </Button>
        <NotFound title="Agent order not found" message="The agent order you are looking for does not exist." backHref="/orders" backLabel="Back to orders" />
      </div>
    );
  }

  const customer = booking.customerId ? customers.find((c) => c.id === booking.customerId) : undefined;
  const agent = booking.agentId
    ? agents.find((a) => a.id === booking.agentId || a.agentId === booking.agentId)
    : undefined;
  const assignedUser = booking.assignedAdminId ? admins.find((u) => u.id === booking.assignedAdminId) : undefined;
  const isAssignedToMe = !!user?.id && booking.assignedAdminId === user.id;
  const canProcess = isAssignedToMe;
  const nextAction = canProcess ? NEXT_ACTION[booking.status] : undefined;
  const timeline = bookingTimeline(booking);
  const isTerminal = TERMINAL_STATUSES.includes(booking.status);
  const canManageReviewOrder =
    (isSuperAdmin || (isAdminUser && isAssignedToMe)) && booking.status === "review_order";
  const canEditDiscount = canManageReviewOrder;
  const canEditOrder = canManageReviewOrder;

  const applyAction = () => {
    if (!pendingAction || !user) return;
    setStatus(booking.id, pendingAction.target, user);
    setPendingAction(null);
  };

  const rejectOrder = () => {
    setStatus(booking.id, "rejected", user ?? undefined);
    setRejectOpen(false);
  };

  const confirmTitle = (() => {
    switch (pendingAction?.target) {
      case "ready_for_delivery": return "Mark order ready for delivery?";
      case "admin_accepted": return "Accept this order?";
      case "rejected": return "Reject this order?";
      case "review_order": return "Return to Review Order?";
      case "completed": return "Complete this order?";
      default: return "Confirm action?";
    }
  })();

  const confirmDescription = (() => {
    switch (pendingAction?.target) {
      case "ready_for_delivery": return `Order ${booking.reference} will be marked ready for delivery. The assigned agent must confirm delivery in the mobile app before you can complete it.`;
      case "admin_accepted": return `You are accepting order ${booking.reference}. It will move to the review stage.`;
      case "rejected": return `This will reject order ${booking.reference}. This action cannot be undone.`;
      case "review_order": return `Order ${booking.reference} will be moved back to Review Order so items, quantities, and discounts can be updated before processing again.`;
      case "completed": return `Order ${booking.reference} will be marked as completed. This should be done only after the agent has confirmed delivery.`;
      default: return "";
    }
  })();

  return (
    <div className="space-y-5">
      <Breadcrumb items={[{ label: "Operations" }, { label: "Orders", href: "/orders" }, { label: "Agent Orders" }, { label: booking.reference }]} />

      <div className="flex flex-col gap-4 rounded-xl border bg-card p-4 sm:p-5 lg:flex-row lg:items-start lg:justify-between">
        <div className="space-y-3">
          <Button variant="ghost" size="sm" className="-ml-3 h-8 px-2" onClick={() => navigate("/orders")}><ArrowLeft className="h-4 w-4" aria-hidden />Back</Button>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-semibold tracking-tight text-foreground">{booking.reference}</h1>
            <StatusBadge variant={getStatusVariant(booking.status)} label={humanize(booking.status)} />
          </div>
          <p className="text-sm text-muted-foreground">{booking.customerName} · {booking.items.length} item(s) · {formatDate(booking.bookingDate)}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2 lg:justify-end">
          {isAdminUser && booking.status === "pending" && (
            <>
              <Button size="sm" onClick={() => setStatus(booking.id, "accepted", user ?? undefined)}><CheckCircle2 className="h-4 w-4" aria-hidden />Accept</Button>
              <Button size="sm" variant="destructive" onClick={() => setRejectOpen(true)}><XCircle className="h-4 w-4" aria-hidden />Reject</Button>
            </>
          )}
          {isSuperAdmin && !isTerminal && booking.status === "accepted" && !booking.assignedAdminId && (
            <Button size="sm" onClick={() => setAssignmentOpen(true)}><UserCheck className="h-4 w-4" aria-hidden />Assign Order</Button>
          )}
          {isSuperAdmin && booking.status === "assigned" && !!booking.assignedAdminId && (
            <Button size="sm" variant="outline" onClick={() => setAssignmentOpen(true)}><RefreshCw className="h-4 w-4" aria-hidden />Reassign</Button>
          )}
          {(canProcess || isSuperAdmin) && booking.status === "processing" && (
            <Button size="sm" variant="outline" onClick={() => setPendingAction({ target: "review_order", label: "Return to Review Order" })}>
              <RefreshCw className="h-4 w-4" aria-hidden />Return to Review Order
            </Button>
          )}
          {nextAction && (
            <Button size="sm" onClick={nextAction.confirm ? () => setPendingAction({ target: nextAction.target, label: nextAction.label }) : () => setStatus(booking.id, nextAction.target, user ?? undefined)}>
              <CheckCircle2 className="h-4 w-4" aria-hidden />{nextAction.label}
            </Button>
          )}
        </div>
      </div>

      {booking.status === "assigned" && booking.assignedAdminName && (
        <Notice text={<>Assigned to <span className="font-medium text-foreground">{booking.assignedAdminName}</span>. Awaiting acceptance by the assigned admin.</>} />
      )}
      {booking.assignedAdminId && !isAssignedToMe && !isTerminal && booking.status !== "assigned" && (
        <Notice text={<>This order is assigned to <span className="font-medium text-foreground">{booking.assignedAdminName}</span>. You can view its details but cannot process it.</>} />
      )}
      {booking.status === "ready_for_delivery" && (
        <Notice text="This order is ready for delivery. The assigned agent must confirm delivery in the mobile app before you can complete it." />
      )}
      {booking.status === "delivered" && (
        <Notice text="The agent confirmed delivery. You can now mark this order as completed." />
      )}
      {isAdminUser && isTerminal && (
        <Notice text={<>This order is <span className="font-medium text-foreground">{humanize(booking.status).toLowerCase()}</span> and no further action is available.</>} />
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
            <CardHeader className="flex flex-row items-center justify-between gap-3 pb-3">
              <CardTitle className="text-base">Ordered Products</CardTitle>
              <div className="flex flex-wrap items-center gap-2">
                {canEditOrder && (
                  <Button type="button" variant="outline" size="sm" className="gap-2" onClick={() => setEditOpen(true)}>
                    <Pencil className="h-4 w-4" aria-hidden />Edit Order
                  </Button>
                )}
                {canEditDiscount && (
                  <Button type="button" variant="outline" size="sm" className="gap-2" onClick={() => setDiscountOpen(true)}>
                    <BadgePercent className="h-4 w-4" aria-hidden />{booking.discount > 0 ? "Edit discount" : "Add discount"}
                  </Button>
                )}
              </div>
            </CardHeader>
            <CardContent className="pt-0">
              {booking.items.length === 0 ? (
                <EmptyState title="No items" description="This order has no product items." className="py-8" />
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
                            <TableRow key={item.id || item.productId}>
                              <TableCell>
                                <div className="flex items-center gap-3">
                                  <div className="h-10 w-10 shrink-0 overflow-hidden rounded-md border bg-muted/40">
                                    {image ? <img src={image} alt="" className="h-full w-full object-cover" loading="lazy" /> : <div className="flex h-full w-full items-center justify-center text-muted-foreground"><Package className="h-4 w-4" aria-hidden /></div>}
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
            <CardHeader className="pb-3"><CardTitle className="flex items-center gap-2 text-base"><History className="h-4 w-4 text-muted-foreground" aria-hidden />Activity Log</CardTitle></CardHeader>
            <CardContent className="pt-0">
              {timeline.length === 0 ? (
                <EmptyState title="No activity yet" description="Order activity will appear here." className="py-8" />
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
            <InfoRow label="Name" value={customer?.fullName ?? booking.customerName} />
            <InfoRow label="Contact" value={customer?.contactNumber ?? booking.customerContact ?? "—"} />
            <InfoRow label="Address" value={customer?.address ?? booking.customerAddress ?? "—"} />
          </InfoCard>

          <InfoCard title="Agent Information" icon={<UserCheck className="h-4 w-4 text-muted-foreground" aria-hidden />}>
            <InfoRow label="Agent" value={agent?.fullName ?? booking.agentName} />
            <InfoRow label="Contact" value={agent?.contactNumber ?? "—"} />
            <InfoRow label="Email" value={agent?.email ?? "—"} />
            <InfoRow label="Address" value={agent?.address ?? "—"} />
          </InfoCard>

          <InfoCard title="Order Information" icon={<CalendarDays className="h-4 w-4 text-muted-foreground" aria-hidden />}>
            <InfoRow label="Order date" value={formatDate(booking.bookingDate)} />
            <InfoRow label="Pickup date" value={formatDate(booking.pickupDate)} />
            <InfoRow label="Assigned admin" value={booking.assignedAdminName ? `${booking.assignedAdminName}${assignedUser?.role === "SUPER_ADMIN" ? " (Super Admin)" : ""}` : "Unassigned"} />
            {booking.assignedByName ? <InfoRow label="Assigned by" value={booking.assignedByName} /> : null}
            {booking.assignmentDate ? <InfoRow label="Assignment date" value={formatDateTime(booking.assignmentDate)} /> : null}
            <InfoRow label="Last updated" value={formatDateTime(booking.updatedAt)} />
            {booking.notes ? (
              <div className="rounded-md border bg-muted/20 p-3">
                <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Notes</p>
                <p className="mt-1 text-sm text-foreground">{booking.notes}</p>
              </div>
            ) : null}
          </InfoCard>
        </div>
      </div>

      <ConfirmDialog open={rejectOpen} onOpenChange={setRejectOpen} title="Reject this order?" description={`This will reject order ${booking.reference}. This action cannot be undone.`} confirmText="Reject" destructive onConfirm={rejectOrder} />
      <ConfirmDialog open={pendingAction !== null} onOpenChange={(o) => !o && setPendingAction(null)} title={confirmTitle} description={confirmDescription} confirmText={pendingAction?.label ?? "Confirm"} onConfirm={applyAction} />

      {user &&
        isSuperAdmin &&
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
              if (booking.assignedAdminId) reassignBooking(booking.id, admin, by);
              else assignBooking(booking.id, admin, by);
            }}
          />
        )}

      <DiscountDialog open={discountOpen} onOpenChange={setDiscountOpen} subtotal={booking.subtotal} currentDiscount={booking.discount ?? 0} onSave={(discount, note) => applyDiscount(booking.id, discount, user ?? undefined, note)} />
      <EditOrderDialog
        open={editOpen}
        onOpenChange={setEditOpen}
        reference={booking.reference}
        initialItems={booking.items.map((item) => ({
          productId: item.productId,
          productName: item.productName,
          sku: item.sku ?? "",
          quantity: item.quantity,
          unitPrice: item.unitPrice,
        }))}
        currentDiscount={booking.discount ?? 0}
        onSave={async ({ items }) => {
          await updateOrder(booking.id, { items });
        }}
      />
    </div>
  );
}

function BookingProgressStepper({ status }: { status: BookingStatus }) {
  const isTerminalOffFlow = status === "cancelled" || status === "rejected";
  const currentIdx = BOOKING_STATUS_FLOW.indexOf(status);
  const completedIdx = status === "completed" ? BOOKING_STATUS_FLOW.length - 1 : currentIdx;

  return (
    <Card>
      <CardHeader className="pb-3"><CardTitle className="text-base">Order Progress</CardTitle></CardHeader>
      <CardContent className="pt-0">
        <div className="overflow-x-auto">
          <ol className="flex min-w-[720px] items-start gap-2">
            {BOOKING_STATUS_FLOW.map((step, idx) => {
              const done = !isTerminalOffFlow && completedIdx >= idx;
              const current = !isTerminalOffFlow && currentIdx === idx;
              return (
                <li key={step} className="flex min-w-0 flex-1 flex-col items-center text-center">
                  <div className="flex w-full items-center">
                    <div className={`h-px flex-1 ${idx === 0 ? "bg-transparent" : done || current ? "bg-primary/40" : "bg-border"}`} />
                    <div className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border text-xs font-semibold ${done ? "border-primary bg-primary text-primary-foreground" : current ? "border-primary bg-primary-light text-primary-dark" : "border-border bg-card text-muted-foreground"}`}>
                      {done ? <CheckCircle2 className="h-4 w-4" aria-hidden /> : idx + 1}
                    </div>
                    <div className={`h-px flex-1 ${idx === BOOKING_STATUS_FLOW.length - 1 ? "bg-transparent" : done ? "bg-primary/40" : "bg-border"}`} />
                  </div>
                  <span className={`mt-2 text-[11px] leading-tight ${current ? "font-semibold text-primary-dark" : done ? "text-foreground" : "text-muted-foreground"}`}>{humanize(step)}</span>
                </li>
              );
            })}
          </ol>
        </div>
        {isTerminalOffFlow ? <div className="mt-3 rounded-md border border-destructive/20 bg-destructive/5 px-3 py-2 text-sm text-destructive">This order is {humanize(status).toLowerCase()}.</div> : null}
      </CardContent>
    </Card>
  );
}

function InfoCard({ title, icon, children }: { title: string; icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <Card>
      <CardHeader className="pb-3"><CardTitle className="flex items-center gap-2 text-base">{icon}{title}</CardTitle></CardHeader>
      <CardContent className="space-y-3 pt-0">{children}</CardContent>
    </Card>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">{label}</p>
      <p className="text-sm text-foreground break-words">{value}</p>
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

function Notice({ text }: { text: React.ReactNode }) {
  return (
    <div className="flex items-start gap-2 rounded-lg border bg-muted/30 px-3 py-2 text-sm text-muted-foreground">
      <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
      <div>{text}</div>
    </div>
  );
}