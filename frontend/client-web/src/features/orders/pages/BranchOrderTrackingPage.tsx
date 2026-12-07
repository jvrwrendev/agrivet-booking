import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";

import { OrderTrackingView } from "@/features/orders/components/OrderTrackingView";
import { ErrorState } from "@/components/common/ErrorState";
import { Skeleton } from "@/components/ui/skeleton";
import { useBranchOrdersStore } from "@/features/branch-orders/hooks/useBranchOrdersStore";

export function BranchOrderTrackingPage() {
  const { id } = useParams<{ id: string }>();
  const { getOrder, loadOrder, loading, error } = useBranchOrdersStore();

  const order = id ? getOrder(id) : undefined;
  const [loadAttempted, setLoadAttempted] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    if (!id || getOrder(id)) {
      setLoadAttempted(true);
      return;
    }
    let cancelled = false;
    setLoadError(null);
    void loadOrder(id)
      .then((result) => {
        if (!cancelled && !result) {
          setLoadError("Could not load branch order. Please try again.");
        }
      })
      .finally(() => {
        if (!cancelled) setLoadAttempted(true);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, loadOrder]);

  if (!order) {
    if (loading || !loadAttempted) {
      return (
        <div className="space-y-4">
          <Skeleton className="h-10 w-64" />
          <Skeleton className="h-[420px] w-full" />
        </div>
      );
    }
    const displayError = loadError ?? error;
    if (displayError) {
      return (
        <ErrorState
          title="Could not load branch order"
          message={displayError}
          onRetry={() => {
            setLoadError(null);
            setLoadAttempted(false);
            if (id) {
              void loadOrder(id)
                .then((result) => {
                  if (!result) {
                    setLoadError(
                      "Could not load branch order. Please try again.",
                    );
                  }
                })
                .finally(() => setLoadAttempted(true));
            }
          }}
        />
      );
    }
  }

  return (
    <OrderTrackingView
      order={
        order
          ? {
              id: order.id,
              reference: order.reference,
              status: order.status,
              statusHistory: order.statusHistory,
              createdAt: order.createdAt,
              assignmentDate: order.assignmentDate,
              assignedAdminId: order.assignedAdminId,
              assignedAdminName: order.assignedAdminName,
              assignedByName: order.assignedByName,
              totalAmount: order.totalAmount,
              items: order.items,
            }
          : undefined
      }
      noun="order"
      description={order?.branchName ?? ""}
      breadcrumbs={[
        { label: "Operations", href: "/orders" },
        { label: "Orders", href: "/orders" },
        { label: "Live Tracking" },
      ]}
      detailHref={order ? `/orders/branch/${order.id}` : "/orders"}
      notFound={{
        title: "Order not found",
        message: "The branch order you are trying to track does not exist.",
        backHref: "/orders",
        backLabel: "Back to orders",
      }}
      isTerminal={
        order?.status === "rejected" || order?.status === "completed"
      }
      summaryRows={[
        { label: "Branch", value: order?.branchName ?? "—" },
        { label: "Order date", value: order?.orderDate ?? "—" },
        ...(order?.notes ? [{ label: "Notes", value: order.notes }] : []),
      ]}
    />
  );
}
