export type SalesAnalyticsPeriod = "weekly" | "monthly" | "yearly";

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
  /** Anchor date used to select the period, `YYYY-MM-DD`. */
  anchor: string;
  /** First day of the selected period. */
  periodStart: string;
  /** Last day of the selected period. */
  periodEnd: string;
  /** False when the user navigated to an older period. */
  isCurrentPeriod: boolean;
  totalSales: number;
  completedOrders: number;
  previousTotalSales: number;
  /** Percentage change vs. the previous equivalent period, or null when there is no baseline. */
  growthPercent: number | null;
  points: SalesAnalyticsPoint[];
  generatedAt: string;
}
