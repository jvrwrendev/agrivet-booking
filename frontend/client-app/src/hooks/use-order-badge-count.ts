import { useCallback, useEffect, useState } from "react";

import { useAuth } from "@/hooks/use-auth";
import { useRealtimeRefresh } from "@/hooks/use-realtime-refresh";
import { listBookingsForAgent } from "@/services/booking.service";
import { listOrdersForBranch } from "@/services/branch-order.service";

/** Orders that are still moving through the workflow (not finished/closed). */
const ACTIVE_BOOKING_STATUSES = new Set([
  "pending",
  "accepted",
  "assigned",
  "admin_accepted",
  "review_order",
  "confirmed",
  "processing",
  "ready",
  "ready_for_delivery",
]);

const ACTIVE_BRANCH_ORDER_STATUSES = new Set([
  "pending",
  "accepted",
  "assigned",
  "admin_accepted",
  "review_order",
  "processing",
  "ready",
  "ready_for_delivery",
]);

export interface OrderBadgeCounts {
  bookings: number;
  branchOrders: number;
}

/**
 * Lightweight active-order counts for the bottom navigation.
 * Refreshes over the realtime connection instead of polling.
 */
export function useOrderBadgeCount(): OrderBadgeCounts {
  const { user } = useAuth();
  const [bookings, setBookings] = useState(0);
  const [branchOrders, setBranchOrders] = useState(0);

  const load = useCallback(async () => {
    if (user?.role === "AGENT" && user.agentId) {
      const list = await listBookingsForAgent(user.agentId);
      setBookings(list.filter((b) => ACTIVE_BOOKING_STATUSES.has(b.status)).length);
      return;
    }
    if (user?.role === "BRANCH" && user.branchId) {
      const list = await listOrdersForBranch(user.branchId);
      setBranchOrders(
        list.filter((o) => ACTIVE_BRANCH_ORDER_STATUSES.has(o.status)).length,
      );
    }
  }, [user]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- state is set asynchronously after the request resolves
    void load().catch(() => undefined);
  }, [load]);

  useRealtimeRefresh(["bookings", "branch-orders"], () => {
    void load().catch(() => undefined);
  });

  return { bookings, branchOrders };
}
