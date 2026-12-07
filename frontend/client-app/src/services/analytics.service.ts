import { request } from "@/lib/api-client";
import type {
  AgentSalesAnalytics,
  SalesAnalyticsPeriod,
} from "@/types/analytics";

/** Bucketed completed-sales series for the authenticated agent. */
export async function getAgentSalesAnalytics(
  period: SalesAnalyticsPeriod
): Promise<AgentSalesAnalytics> {
  return request<AgentSalesAnalytics>(
    `/bookings/analytics?period=${encodeURIComponent(period)}`
  );
}
