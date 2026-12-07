export type SalesAnalyticsPeriod = "daily" | "weekly" | "monthly";

export interface SalesAnalyticsPoint {
  /** Short axis label, e.g. "Dec 3". */
  label: string;
  /** First day of the bucket in Manila time, `YYYY-MM-DD`. */
  date: string;
  sales: number;
  orders: number;
}

export interface AgentSalesAnalytics {
  period: SalesAnalyticsPeriod;
  currency: "PHP";
  totalSales: number;
  completedOrders: number;
  previousTotalSales: number;
  /** Percentage change vs. the previous equivalent period, or null when there is no baseline. */
  growthPercent: number | null;
  points: SalesAnalyticsPoint[];
  generatedAt: string;
}
