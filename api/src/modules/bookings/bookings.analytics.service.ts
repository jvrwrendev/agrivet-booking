import { Errors } from "../../lib/app-error.js";
import { prisma } from "../../lib/prisma.js";
import type { AgentSalesAnalyticsQueryDto } from "./dto/index.js";
import type { BookingActor } from "./bookings.service.js";

const TZ = "Asia/Manila";

export type SalesAnalyticsPeriod = "daily" | "weekly" | "monthly";

export interface SalesAnalyticsPoint {
  /** Short axis label, e.g. "Dec 3". */
  label: string;
  /** First day of the bucket in Manila time, `YYYY-MM-DD`. */
  date: string;
  /** Completed sales recorded in this bucket. */
  sales: number;
  /** Number of completed orders in this bucket. */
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

interface CalendarDate {
  year: number;
  month: number;
  day: number;
}

interface Bucket {
  start: Date;
  end: Date;
  label: string;
  date: string;
}

const BUCKET_COUNT: Record<SalesAnalyticsPeriod, number> = {
  daily: 7,
  weekly: 6,
  monthly: 6,
};

function pad2(value: number): string {
  return String(value).padStart(2, "0");
}

/** Manila calendar parts for an instant (Asia/Manila is UTC+8, no DST). */
function manilaParts(date: Date): CalendarDate {
  const fmt = new Intl.DateTimeFormat("en-CA", {
    timeZone: TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  const parts = fmt.formatToParts(date);
  const get = (type: string) =>
    Number(parts.find((part) => part.type === type)?.value ?? 0);
  return { year: get("year"), month: get("month"), day: get("day") };
}

/** Instant corresponding to 00:00 Manila time on the given calendar date. */
function manilaStart(date: CalendarDate): Date {
  return new Date(
    `${date.year}-${pad2(date.month)}-${pad2(date.day)}T00:00:00.000+08:00`,
  );
}

function addDays(date: CalendarDate, delta: number): CalendarDate {
  const next = new Date(
    Date.UTC(date.year, date.month - 1, date.day + delta),
  );
  return {
    year: next.getUTCFullYear(),
    month: next.getUTCMonth() + 1,
    day: next.getUTCDate(),
  };
}

function addMonths(date: CalendarDate, delta: number): CalendarDate {
  const next = new Date(Date.UTC(date.year, date.month - 1 + delta, 1));
  return {
    year: next.getUTCFullYear(),
    month: next.getUTCMonth() + 1,
    day: 1,
  };
}

function dateKey(date: CalendarDate): string {
  return `${date.year}-${pad2(date.month)}-${pad2(date.day)}`;
}

function labelFor(date: CalendarDate, period: SalesAnalyticsPeriod): string {
  if (period === "monthly") {
    return new Intl.DateTimeFormat("en-PH", {
      month: "short",
      timeZone: "UTC",
    }).format(new Date(Date.UTC(date.year, date.month - 1, 1)));
  }
  return new Intl.DateTimeFormat("en-PH", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(date.year, date.month - 1, date.day)));
}

/**
 * Builds ascending buckets for the current window followed by the previous
 * equivalent window. The last `BUCKET_COUNT` buckets are "current".
 */
function buildBuckets(period: SalesAnalyticsPeriod): Bucket[] {
  const count = BUCKET_COUNT[period];
  const total = count * 2;
  const today = manilaParts(new Date());
  const buckets: Bucket[] = [];

  if (period === "daily") {
    for (let offset = total - 1; offset >= 0; offset -= 1) {
      const day = addDays(today, -offset);
      const start = manilaStart(day);
      const end = manilaStart(addDays(day, 1));
      buckets.push({ start, end, label: labelFor(day, period), date: dateKey(day) });
    }
    return buckets;
  }

  if (period === "weekly") {
    const weekday = new Date(
      Date.UTC(today.year, today.month - 1, today.day),
    ).getUTCDay();
    const daysSinceMonday = (weekday + 6) % 7;
    const thisMonday = addDays(today, -daysSinceMonday);

    for (let offset = total - 1; offset >= 0; offset -= 1) {
      const weekStart = addDays(thisMonday, -offset * 7);
      const start = manilaStart(weekStart);
      const end = manilaStart(addDays(weekStart, 7));
      buckets.push({
        start,
        end,
        label: labelFor(weekStart, period),
        date: dateKey(weekStart),
      });
    }
    return buckets;
  }

  for (let offset = total - 1; offset >= 0; offset -= 1) {
    const monthStart = addMonths(today, -offset);
    const start = manilaStart(monthStart);
    const end = manilaStart(addMonths(monthStart, 1));
    buckets.push({
      start,
      end,
      label: labelFor(monthStart, period),
      date: dateKey(monthStart),
    });
  }
  return buckets;
}

function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function round1(value: number): number {
  return Math.round((value + Number.EPSILON) * 10) / 10;
}

export async function getAgentSalesAnalytics(
  query: AgentSalesAnalyticsQueryDto,
  actor: BookingActor,
): Promise<AgentSalesAnalytics> {
  if (actor.role !== "AGENT") {
    throw Errors.forbidden("Sales analytics are only available to agents");
  }
  if (!actor.agentId) {
    throw Errors.forbidden("No agent profile is linked to this account");
  }

  const period = query.period;
  const currentCount = BUCKET_COUNT[period];
  const buckets = buildBuckets(period).map((bucket) => ({
    ...bucket,
    sales: 0,
    orders: 0,
  }));
  const firstBucket = buckets[0];
  if (!firstBucket) {
    throw Errors.badRequest("Unable to resolve the analytics date range");
  }
  const currentBuckets = buckets.slice(-currentCount);
  const previousBuckets = buckets.slice(0, currentCount);
  const windowStart = firstBucket.start;

  // `updatedAt` moves whenever a booking is updated (including the update that
  // marks it completed), so it is a safe, index-friendly pre-filter. The exact
  // completion instant is taken from the status history below.
  const rows = await prisma.booking.findMany({
    where: {
      agentId: actor.agentId,
      status: "COMPLETED",
      updatedAt: { gte: windowStart },
    },
    select: {
      id: true,
      totalAmount: true,
      updatedAt: true,
      statusHistory: {
        where: { toStatus: "COMPLETED" },
        orderBy: { createdAt: "desc" },
        take: 1,
        select: { createdAt: true },
      },
    },
  });

  for (const row of rows) {
    const completedAt = row.statusHistory[0]?.createdAt ?? row.updatedAt;
    const bucket = buckets.find(
      (candidate) =>
        completedAt >= candidate.start && completedAt < candidate.end,
    );
    if (!bucket) continue;
    bucket.sales += Number(row.totalAmount ?? 0);
    bucket.orders += 1;
  }

  const totalSales = round2(
    currentBuckets.reduce((sum, bucket) => sum + bucket.sales, 0),
  );
  const completedOrders = currentBuckets.reduce(
    (sum, bucket) => sum + bucket.orders,
    0,
  );
  const previousTotalSales = round2(
    previousBuckets.reduce((sum, bucket) => sum + bucket.sales, 0),
  );

  const growthPercent =
    previousTotalSales > 0
      ? round1(((totalSales - previousTotalSales) / previousTotalSales) * 100)
      : null;

  return {
    period,
    currency: "PHP",
    totalSales,
    completedOrders,
    previousTotalSales,
    growthPercent,
    points: currentBuckets.map((bucket) => ({
      label: bucket.label,
      date: bucket.date,
      sales: round2(bucket.sales),
      orders: bucket.orders,
    })),
    generatedAt: new Date().toISOString(),
  };
}
