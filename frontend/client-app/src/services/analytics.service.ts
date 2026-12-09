import { request } from "@/lib/api-client";
import type {
  AgentSalesAnalytics,
  SalesAnalyticsPeriod,
} from "@/types/analytics";

/**
 * Bucketed completed-sales series for the authenticated agent.
 * `anchor` is any date inside the requested period (`YYYY-MM-DD`).
 */
export async function getAgentSalesAnalytics(
  period: SalesAnalyticsPeriod,
  anchor?: string
): Promise<AgentSalesAnalytics> {
  const query = new URLSearchParams({ period });
  if (anchor) query.set("anchor", anchor);
  return request<AgentSalesAnalytics>(`/bookings/analytics?${query.toString()}`);
}
