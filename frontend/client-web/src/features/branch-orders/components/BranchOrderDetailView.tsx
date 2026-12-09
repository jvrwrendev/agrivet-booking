import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  BadgePercent,
  Building2,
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
  UserCheck,
  XCircle,
} from "lucide-react";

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

import { useBranchOrdersStore } from "@/features/branch-orders/hooks/useBranchOrdersStore";
import { useBookingLookups } from "@/features/bookings/hooks/useBookingLookups";
import { AssignmentDialog } from "@/features/bookings/components/AssignmentDialog";
import { DiscountDialog } from "@/features/orders/components/DiscountDialog";
import { EditOrderDialog } from "@/features/orders/components/EditOrderDialog";
import { branchOrderTimeline } from "@/features/orders/lib/orderHistory";
import { useProductsStore } from "@/features/products/hooks/useProductsStore";
import { useAuth } from "@/hooks/useAuth";
import { usePermissions } from "@/hooks/usePermissions";
import { formatCurrency, formatDate, formatDateTime } from "@/lib/utils";
import { getStatusVariant, humanize } from "@/lib/status";
import type { BranchOrderStatus } from "@/types/branch-order";

const TERMINAL_STATUSES = ["completed", "rejected"] as BranchOrderStatus[];
const DISCOUNT_EDITABLE_STATUSES = new Set<BranchOrderStatus>(["review_order"]);
const STEPPER_FLOW: BranchOrderStatus[] = [
  "pending",
  "accepted",
  "assigned",
  "admin_accepted",
  "review_order",
  "processing",
  "ready",
  "ready_for_delivery",
  "received",
  "completed",
];

interface PendingAction {
  target: BranchOrderStatus;
  label: string;
}

const NEXT_ACTION: Record<string, { label: string; target: BranchOrderStatus; confirm?: boolean }> = {
  assigned: { label: "Accept Order", target: "admin_accepted", confirm: true },
  admin_accepted: { label: "Review Order", target: "review_order" },
  review_order: { label: "Process Order", target: "processing" },
  processing: { label: "Mark as Ready", target: "ready" },
  ready: { label: "Ready for Delivery", target: "ready_for_delivery", confirm: true },
  received: { label: "Complete Order", target: "completed", confirm: true },
};

const CONFIRM_COPY: Record<string, { title: string; description: (reference: string) => string }> = {
  ready_for_delivery: {
    title: "Mark order ready for delivery?",
    description: (ref) => `Order ${ref} will be marked ready for delivery. A system administrator completes it after a successful delivery.`,
  },
  completed: {
    title: "Complete this order?",
    description: (ref) => `Order ${ref} will be marked completed. This cannot be undone.`,
  },
  admin_accepted: {
    title: "Accept this order?",
    description: (ref) => `You are accepting order ${ref}. It will move to the review stage.`,
  },
  review_order: {
    title: "Return to Review Order?",
    description: (ref) => `Order ${ref} will be moved back to Review Order so items, quantities, and discounts can be updated before processing again.`,
  },
  rejected: {
    title: "Reject this order?",
    description: (ref) => `Order ${ref} will be rejected and cannot be processed further.`,
  },
};

export interface BranchOrderDetailViewProps {
  backHref: string;
  backLabel: string;
  breadcrumbs: { label: string; href?: string }[];
}

export function BranchOrderDetailView({ backHref, backLabel, breadcrumbs }: BranchOrderDetailViewProps) {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { getOrder, loadOrder, loading, error, setStatus, assignOrder, reassignOrder, applyDiscount, updateOrder } = useBranchOrdersStore();
  const { user } = useAuth();
  const { isSuperAdmin } = usePermissions();
  const { admins } = useBookingLookups(true);
  const { products } = useProductsStore();

  const [pendingAction, setPendingAction] = useState<PendingAction | null>(null);
  const [assignmentOpen, setAssignmentOpen] = useState(false);
  const [discountOpen, setDiscountOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [loadAttempted, setLoadAttempted] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const order = id ? getOrder(id) : undefined;

  useEffect(() => {
    if (!id || getOrder(id)) {
      setLoadAttempted(true);
      return;
    }
    let cancelled = false;
    setLoadError(null);
    void loadOrder(id)
      .then((result) => {
        if (!cancelled && !result) setLoadError("Could not load branch order. Please try again.");
      })
      .finally(() => {
        if (!cancelled) setLoadAttempted(true);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, loadOrder]);

  const productImageById = useMemo(() => {
    const map = new Map<string, string | undefined>();
    for (const p of products) map.set(p.id, p.image);
    return map;
  }, [products]);

  if (!order) {
    const waiting = loading || !loadAttempted;
    const displayError = loadError ?? error;
    return (
      <div className="space-y-4">
        <Button asChild variant="ghost" size="sm" className="-ml-2">
          <Link to={backHref}><ArrowLeft className="h-4 w-4" aria-hidden />{backLabel}</Link>
        </Button>
        {waiting ? <OrderDetailSkeleton /> : displayError ? (
          <ErrorState
            title="Could not load branch order"
            message={displayError}
            onRetry={() => {
              setLoadError(null);
              setLoadAttempted(false);
              if (id) {
                void loadOrder(id)
                  .then((result) => {
                    if (!result) setLoadError("Could not load branch order. Please try again.");
                  })
                  .finally(() => setLoadAttempted(true));
              }
            }}
          />
        ) : (
          <NotFound title="Branch order not found" message="The branch order you are looking for does not exist." backHref={backHref} backLabel={backLabel} />
        )}
      </div>
    );
  }

  const assignedUser = order.assignedAdminId ? admins.find((u) => u.id === order.assignedAdminId) : undefined;
  const isAdminUser = user?.role === "ADMIN" || user?.role === "SUPER_ADMIN";
  const isAssignedToMe = !!user?.id && order.assignedAdminId === user.id;
  const canProcess = isAssignedToMe;
  const canManageReviewOrder =
    (isSuperAdmin || (isAdminUser && isAssignedToMe)) && order.status === "review_order";
  const canEditDiscount = canManageReviewOrder;
  const canEditOrder = canManageReviewOrder;
  const nextAction = canProcess ? NEXT_ACTION[order.status] : undefined;
  const timeline = branchOrderTimeline(order);
  const isTerminal = TERMINAL_STATUSES.includes(order.status);
  // Reassign is allowed only while the order is still Assigned and has not yet
  // been accepted by the assigned admin. System Admin only.
  const canReassign =
    isSuperAdmin && !!order.assignedAdminId && order.status === "assigned";
  const canAssignAdmin =
    isSuperAdmin && order.status === "accepted" && !order.assignedAdminId;

  const applyAction = () => {
    if (!pendingAction || !user) return;
    setStatus(order.id, pendingAction.target, user);
    setPendingAction(null);
  };

  const confirmCopy = pendingAction ? CONFIRM_COPY[pendingAction.target] : undefined;

  return (
    <div className="space-y-5">
      <Breadcrumb items={[...breadcrumbs, { label: order.reference }]} />

      <div className="flex flex-col gap-4 rounded-xl border bg-card p-4 sm:p-5 lg:flex-row lg:items-start lg:justify-between">
        <div className="space-y-3">
          <Button variant="ghost" size="sm" className="-ml-3 h-8 px-2" onClick={() => navigate(backHref)}>
            <ArrowLeft className="h-4 w-4" aria-hidden />Back
          </Button>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-semibold tracking-tight text-foreground">{order.reference}</h1>
            <StatusBadge variant={getStatusVariant(order.status)} label={humanize(order.status)} />
          </div>
          <p className="text-sm text-muted-foreground">{order.branchName} · {order.items.length} item(s) · {formatDate(order.orderDate)}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2 lg:justify-end">
          {isAdminUser && order.status === "pending" && (
            <>
              <Button size="sm" onClick={() => setStatus(order.id, "accepted", user ?? undefined)}><CheckCircle2 className="h-4 w-4" aria-hidden />Accept Order</Button>
              <Button size="sm" variant="destructive" onClick={() => setPendingAction({ target: "rejected", label: "Reject Order" })}><XCircle className="h-4 w-4" aria-hidden />Reject Order</Button>
            </>
          )}
          {canAssignAdmin && <Button size="sm" onClick={() => setAssignmentOpen(true)}><UserCheck className="h-4 w-4" aria-hidden />Assign Order</Button>}
          {canReassign && <Button size="sm" variant="outline" onClick={() => setAssignmentOpen(true)}><RefreshCw className="h-4 w-4" aria-hidden />Reassign</Button>}
          {(canProcess || isSuperAdmin) && order.status === "processing" && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => setPendingAction({ target: "review_order", label: "Return to Review Order" })}
            >
              <RefreshCw className="h-4 w-4" aria-hidden />Return to Review Order
            </Button>
          )}
          {nextAction && (
            <Button
              size="sm"
              onClick={nextAction.confirm ? () => setPendingAction({ target: nextAction.target, label: nextAction.label }) : () => setStatus(order.id, nextAction.target, user ?? undefined)}
            >
              <CheckCircle2 className="h-4 w-4" aria-hidden />{nextAction.label}
            </Button>
          )}
        </div>
      </div>

      {order.status === "pending" && <Notice text="This order is awaiting acceptance from a system administrator." />}
      {order.status === "assigned" && order.assignedAdminName && (
        <Notice text={<>Assigned to <span className="font-medium text-foreground">{order.assignedAdminName}</span>. Awaiting acceptance by the assigned admin.</>} />
      )}
      {order.status === "ready" && <Notice text="Mark this order ready for delivery once it has been prepared." />}
      {order.status === "ready_for_delivery" && <Notice text="This order is ready for delivery. The branch must confirm receipt in the mobile app before you can complete it." />}
      {order.status === "received" && <Notice text="The branch confirmed receipt. You can now mark this order as completed." />}
      {order.assignedAdminId && !isAssignedToMe && !isTerminal && order.status !== "assigned" && (
        <Notice text={<>This order is assigned to <span className="font-medium text-foreground">{order.assignedAdminName}</span>. You can view its details but cannot process it.</>} />
      )}
      {isAdminUser && isTerminal && (
        <Notice text={<>This order is <span className="font-medium text-foreground">{humanize(order.status).toLowerCase()}</span> and no further action is available.</>} />
      )}

      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <StatisticsCard label="Total Items" value={order.totalQuantity} icon={<Package className="h-4 w-4" aria-hidden />} />
        <StatisticsCard label="Subtotal" value={formatCurrency(order.subtotal)} icon={<ReceiptText className="h-4 w-4" aria-hidden />} />
        <StatisticsCard label="Discounts" value={formatCurrency(order.discount)} icon={<Tag className="h-4 w-4" aria-hidden />} />
        <StatisticsCard label="Total Amount" value={formatCurrency(order.totalAmount)} icon={<PhilippinePeso className="h-4 w-4" aria-hidden />} />
      </div>

      <ProgressStepper status={order.status} flow={STEPPER_FLOW} />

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
                    <BadgePercent className="h-4 w-4" aria-hidden />
                    {order.discount > 0 ? "Edit discount" : "Add discount"}
                  </Button>
                )}
              </div>
            </CardHeader>
            <CardContent className="pt-0">
              {order.items.length === 0 ? (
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
                        {order.items.map((item, i) => {
                          const image = item.productId ? productImageById.get(item.productId) : undefined;
                          return (
                            <TableRow key={`${item.productName}-${i}`}>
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
                      <SummaryLine label="Subtotal" value={formatCurrency(order.subtotal)} />
                      <SummaryLine label="Discounts" value={`-${formatCurrency(order.discount)}`} />
                      <div className="border-t pt-2">
                        <div className="flex items-center justify-between font-semibold text-foreground">
                          <span>Total Amount</span>
                          <span className="text-primary-dark tabular-nums">{formatCurrency(order.totalAmount)}</span>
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
              <CardTitle className="flex items-center gap-2 text-base"><History className="h-4 w-4 text-muted-foreground" aria-hidden />Activity Log</CardTitle>
            </CardHeader>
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
          <InfoCard title="Branch Information" icon={<Building2 className="h-4 w-4 text-muted-foreground" aria-hidden />}>
            <InfoRow label="Branch" value={order.branchName} />
            <InfoRow label="Branch manager" value={order.branchManager ?? "—"} />
            <InfoRow label="Contact" value={order.branchContact ?? "—"} />
            <InfoRow label="Address" value={order.branchAddress ?? "—"} />
          </InfoCard>

          <InfoCard title="Order Information" icon={<CalendarDays className="h-4 w-4 text-muted-foreground" aria-hidden />}>
            <InfoRow label="Order no." value={order.reference} />
            <InfoRow label="Order date" value={formatDate(order.orderDate)} />
            <InfoRow label="Assigned admin" value={order.assignedAdminName ? `${order.assignedAdminName}${assignedUser?.role === "SUPER_ADMIN" ? " (Super Admin)" : ""}` : "Unassigned"} />
            {order.assignedByName ? <InfoRow label="Assigned by" value={order.assignedByName} /> : null}
            {order.assignmentDate ? <InfoRow label="Assignment date" value={formatDateTime(order.assignmentDate)} /> : null}
            <InfoRow label="Last updated" value={formatDateTime(order.createdAt)} />
            {order.notes ? (
              <div className="rounded-md border bg-muted/20 p-3">
                <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Notes</p>
                <p className="mt-1 text-sm text-foreground">{order.notes}</p>
              </div>
            ) : null}
          </InfoCard>
        </div>
      </div>

      <ConfirmDialog
        open={pendingAction !== null}
        onOpenChange={(o) => !o && setPendingAction(null)}
        title={confirmCopy?.title ?? "Confirm action?"}
        description={confirmCopy ? confirmCopy.description(order.reference) : "This action cannot be undone."}
        confirmText={pendingAction?.label ?? "Confirm"}
        destructive={pendingAction?.target === "rejected"}
        onConfirm={applyAction}
      />

      {user &&
        isSuperAdmin &&
        ((order.status === "accepted" && !order.assignedAdminId) ||
          (order.status === "assigned" && !!order.assignedAdminId)) && (
          <AssignmentDialog
            open={assignmentOpen}
            onOpenChange={setAssignmentOpen}
            target={{
              reference: order.reference,
              details: order.branchName,
              assignedAdminId: order.assignedAdminId,
              assignedAdminName: order.assignedAdminName,
              assignedByName: order.assignedByName,
              assignmentDate: order.assignmentDate,
            }}
            admins={admins}
            currentUser={user}
            onAssign={(admin, by) => {
              if (order.assignedAdminId) reassignOrder(order.id, admin, by);
              else assignOrder(order.id, admin, by);
            }}
          />
        )}

      <DiscountDialog
        open={discountOpen}
        onOpenChange={setDiscountOpen}
        subtotal={order.subtotal}
        currentDiscount={order.discount ?? 0}
        onSave={(discount, note) => applyDiscount(order.id, discount, user ?? undefined, note)}
      />
      <EditOrderDialog
        open={editOpen}
        onOpenChange={setEditOpen}
        reference={order.reference}
        initialItems={order.items.map((item) => ({
          productId: item.productId ?? "",
          productName: item.productName,
          sku: item.sku ?? "",
          quantity: item.quantity,
          unitPrice: item.unitPrice,
        }))}
        currentDiscount={order.discount ?? 0}
        onSave={async ({ items }) => {
          await updateOrder(order.id, {
            items: items.filter((i) => i.productId).map((i) => ({ productId: i.productId, quantity: i.quantity })),
          });
        }}
      />
    </div>
  );
}

function ProgressStepper({ status, flow }: { status: string; flow: string[] }) {
  const isTerminalOffFlow = status === "rejected";
  const currentIdx = flow.indexOf(status);
  const completedIdx = status === "completed" ? flow.length - 1 : currentIdx;

  return (
    <Card>
      <CardHeader className="pb-3"><CardTitle className="text-base">Order Progress</CardTitle></CardHeader>
      <CardContent className="pt-0">
        <div className="overflow-x-auto">
          <ol className="flex min-w-[720px] items-start gap-2">
            {flow.map((step, idx) => {
              const done = !isTerminalOffFlow && completedIdx >= idx;
              const current = !isTerminalOffFlow && currentIdx === idx;
              return (
                <li key={step} className="flex min-w-0 flex-1 flex-col items-center text-center">
                  <div className="flex w-full items-center">
                    <div className={`h-px flex-1 ${idx === 0 ? "bg-transparent" : done || current ? "bg-primary/40" : "bg-border"}`} />
                    <div className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border text-xs font-semibold ${done ? "border-primary bg-primary text-primary-foreground" : current ? "border-primary bg-primary-light text-primary-dark" : "border-border bg-card text-muted-foreground"}`}>
                      {done ? <CheckCircle2 className="h-4 w-4" aria-hidden /> : idx + 1}
                    </div>
                    <div className={`h-px flex-1 ${idx === flow.length - 1 ? "bg-transparent" : done ? "bg-primary/40" : "bg-border"}`} />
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

function OrderDetailSkeleton() {
  return (
    <div className="space-y-5">
      <Skeleton className="h-28 w-full rounded-xl" />
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-24 rounded-xl" />)}</div>
      <Skeleton className="h-28 w-full rounded-xl" />
      <div className="grid gap-4 lg:grid-cols-[65fr_35fr]"><Skeleton className="h-96 rounded-xl" /><Skeleton className="h-96 rounded-xl" /></div>
    </div>
  );
}