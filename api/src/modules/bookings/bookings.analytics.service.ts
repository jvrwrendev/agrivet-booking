import { Errors } from "../../lib/app-error.js";
import { prisma } from "../../lib/prisma.js";
import type { AgentSalesAnalyticsQueryDto } from "./dto/index.js";
import type { BookingActor } from "./bookings.service.js";

const TZ = "Asia/Manila";

export type SalesAnalyticsPeriod = "weekly" | "monthly" | "yearly";

export interface SalesAnalyticsPoint {
  /** Short axis label, e.g. "Mon", "12", "Jan". */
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

interface PeriodWindow {
  current: Bucket[];
  previous: Bucket[];
  periodStart: CalendarDate;
  periodEnd: CalendarDate;
  isCurrentPeriod: boolean;
}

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
  const next = new Date(Date.UTC(date.year, date.month - 1, date.day + delta));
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

function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

function dateKey(date: CalendarDate): string {
  return `${date.year}-${pad2(date.month)}-${pad2(date.day)}`;
}

function sameDate(a: CalendarDate, b: CalendarDate): boolean {
  return a.year === b.year && a.month === b.month && a.day === b.day;
}

function parseAnchor(value: string): CalendarDate {
  const [year, month, day] = value.split("-").map(Number);
  const parsed = { year: year ?? 0, month: month ?? 0, day: day ?? 0 };
  const check = new Date(Date.UTC(parsed.year, parsed.month - 1, parsed.day));
  if (
    !year ||
    !month ||
    !day ||
    check.getUTCFullYear() !== parsed.year ||
    check.getUTCMonth() + 1 !== parsed.month ||
    check.getUTCDate() !== parsed.day
  ) {
    throw Errors.badRequest("Invalid anchor date");
  }
  return parsed;
}

function mondayOf(date: CalendarDate): CalendarDate {
  const weekday = new Date(
    Date.UTC(date.year, date.month - 1, date.day),
  ).getUTCDay();
  return addDays(date, -((weekday + 6) % 7));
}

function dayBucket(date: CalendarDate, label: string): Bucket {
  return {
    start: manilaStart(date),
    end: manilaStart(addDays(date, 1)),
    label,
    date: dateKey(date),
  };
}

function monthBucket(monthStart: CalendarDate): Bucket {
  return {
    start: manilaStart(monthStart),
    end: manilaStart(addMonths(monthStart, 1)),
    label: new Intl.DateTimeFormat("en-PH", {
      month: "short",
      timeZone: "UTC",
    }).format(new Date(Date.UTC(monthStart.year, monthStart.month - 1, 1))),
    date: dateKey(monthStart),
  };
}

function weekdayLabel(date: CalendarDate): string {
  return new Intl.DateTimeFormat("en-PH", {
    weekday: "short",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(date.year, date.month - 1, date.day)));
}

/**
 * Builds the selected period and the immediately preceding equivalent period.
 * Weekly = Monday–Sunday, Monthly = each day of the month, Yearly = Jan–Dec.
 */
function buildPeriod(
  period: SalesAnalyticsPeriod,
  anchor: CalendarDate,
  today: CalendarDate,
): PeriodWindow {
  if (period === "weekly") {
    const monday = mondayOf(anchor);
    const current = Array.from({ length: 7 }, (_, index) => {
      const day = addDays(monday, index);
      return dayBucket(day, weekdayLabel(day));
    });
    const previousMonday = addDays(monday, -7);
    const previous = Array.from({ length: 7 }, (_, index) => {
      const day = addDays(previousMonday, index);
      return dayBucket(day, weekdayLabel(day));
    });
    return {
      current,
      previous,
      periodStart: monday,
      periodEnd: addDays(monday, 6),
      isCurrentPeriod: sameDate(monday, mondayOf(today)),
    };
  }

  if (period === "monthly") {
    const first = { year: anchor.year, month: anchor.month, day: 1 };
    const totalDays = daysInMonth(first.year, first.month);
    const current = Array.from({ length: totalDays }, (_, index) => {
      const day = addDays(first, index);
      return dayBucket(day, String(day.day));
    });
    const previousFirst = addMonths(first, -1);
    const previousDays = daysInMonth(previousFirst.year, previousFirst.month);
    const previous = Array.from({ length: previousDays }, (_, index) => {
      const day = addDays(previousFirst, index);
      return dayBucket(day, String(day.day));
    });
    return {
      current,
      previous,
      periodStart: first,
      periodEnd: { year: first.year, month: first.month, day: totalDays },
      isCurrentPeriod:
        first.year === today.year && first.month === today.month,
    };
  }

  const yearStart = { year: anchor.year, month: 1, day: 1 };
  const current = Array.from({ length: 12 }, (_, index) =>
    monthBucket({ year: anchor.year, month: index + 1, day: 1 }),
  );
  const previous = Array.from({ length: 12 }, (_, index) =>
    monthBucket({ year: anchor.year - 1, month: index + 1, day: 1 }),
  );
  return {
    current,
    previous,
    periodStart: yearStart,
    periodEnd: { year: anchor.year, month: 12, day: 31 },
    isCurrentPeriod: anchor.year === today.year,
  };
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
  const anchor = query.anchor ? parseAnchor(query.anchor) : manilaParts(new Date());
  const window = buildPeriod(period, anchor, manilaParts(new Date()));
  const allBuckets = [...window.previous, ...window.current].map((bucket) => ({
    ...bucket,
    sales: 0,
    orders: 0,
  }));
  const firstBucket = allBuckets[0];
  if (!firstBucket) {
    throw Errors.badRequest("Unable to resolve the analytics date range");
  }

  // `updatedAt` moves whenever a booking is updated (including the update that
  // marks it completed), so it is a safe, index-friendly pre-filter. The exact
  // completion instant is taken from the status history below.
  const rows = await prisma.booking.findMany({
    where: {
      agentId: actor.agentId,
      status: "COMPLETED",
      updatedAt: { gte: firstBucket.start },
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
    const bucket = allBuckets.find(
      (candidate) =>
        completedAt >= candidate.start && completedAt < candidate.end,
    );
    if (!bucket) continue;
    bucket.sales += Number(row.totalAmount ?? 0);
    bucket.orders += 1;
  }

  const currentBuckets = allBuckets.slice(window.previous.length);
  const previousBuckets = allBuckets.slice(0, window.previous.length);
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
    anchor: dateKey(anchor),
    periodStart: dateKey(window.periodStart),
    periodEnd: dateKey(window.periodEnd),
    isCurrentPeriod: window.isCurrentPeriod,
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
