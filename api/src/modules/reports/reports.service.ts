import ExcelJS from "exceljs";
import PDFDocument from "pdfkit";
import type { Prisma } from "@prisma/client";
import { Errors } from "../../lib/app-error.js";
import { prisma } from "../../lib/prisma.js";
import type { ReportExportQueryDto, ReportsQueryDto } from "./dto/index.js";

const TZ = "Asia/Manila";
const REVENUE_BOOKING_STATUSES = new Set(["COMPLETED", "READY_FOR_DELIVERY"]);
const REVENUE_BRANCH_ORDER_STATUSES = new Set(["COMPLETED", "READY_FOR_DELIVERY"]);

type ActorRole = "ADMIN" | "SUPER_ADMIN" | "AGENT" | "BRANCH";

export interface AnalyticsFilters {
  dateFrom: string;
  dateTo: string;
  branchId: string | null;
  agentId: string | null;
  productId: string | null;
  categoryId: string | null;
  orderType: "all" | "agent" | "branch";
  period: "daily" | "weekly" | "monthly" | "yearly";
}

export interface ComparisonMetric {
  value: number;
  previousValue: number;
  changePercent: number | null;
}

export interface OverviewStats {
  totalOrders: ComparisonMetric;
  agentOrders: ComparisonMetric;
  branchOrders: ComparisonMetric;
  totalProductsSold: ComparisonMetric;
  grossSales: ComparisonMetric;
  costOfGoodsSold: ComparisonMetric | null;
  grossProfit: ComparisonMetric | null;
  profitMargin: ComparisonMetric | null;
}

export interface SalesPoint {
  label: string;
  periodStart: string;
  allOrders: number;
  agentOrders: number;
  branchOrders: number;
}

export interface FinancialSummary {
  grossSales: number;
  discounts: number;
  returns: number;
  netSales: number;
  costOfGoodsSold: number | null;
  grossProfit: number | null;
  netProfitMargin: number | null;
}

export interface OrderTypeSummary {
  orderType: "agent" | "branch";
  orders: number;
  revenue: number;
  costOfGoodsSold: number | null;
  grossProfit: number | null;
}

export interface TopProductRow {
  productId: string | null;
  productName: string;
  image: string | null;
  quantitySold: number;
  costPrice: number | null;
  sellingPrice: number;
  totalSales: number;
  totalCost: number | null;
  grossProfit: number | null;
  profitMargin: number | null;
}

export interface RankingRow {
  id: string | null;
  name: string;
  orders: number;
  completedOrders: number;
  revenue: number;
  costOfGoodsSold: number | null;
  grossProfit: number | null;
  profitMargin: number | null;
}

export interface ReportsBundle {
  generatedAt: string;
  filters: AnalyticsFilters;
  permissions: { canViewFinancials: boolean };
  overview: OverviewStats;
  salesAnalytics: {
    period: "daily" | "weekly" | "monthly" | "yearly";
    points: SalesPoint[];
    totals: { allOrders: number; agentOrders: number; branchOrders: number };
  };
  financial: FinancialSummary;
  orderComparison: { agentOrders: number; branchOrders: number };
  orderTypeSummaries: OrderTypeSummary[];
  topProducts: TopProductRow[];
  agentRankings: RankingRow[];
  branchRankings: RankingRow[];
  // Backward compat for existing Dashboard/consumers
  summary: {
    totalBookings: number;
    completedBookings: number;
    pendingBookings: number;
    totalRevenue: number;
    uniqueCustomers: number;
  };
  bookingVolumeMonthly: { month: string; count: number }[];
  bookingRevenueMonthly: { month: string; revenue: number }[];
  bookingsByStatus: { status: string; count: number }[];
  inventoryByCategory: { category: string; value: number }[];
  branchPerformance: { branch: string; bookings: number; completed: number; revenue: number }[];
  agentPerformance: { agent: string; bookings: number; completed: number; revenue: number }[];
  lowStockProducts: { name: string; sku: string; stock: number; minimum: number }[];
}

export interface ReportExport {
  filename: string;
  contentType: string;
  body: string | Buffer;
}

interface NormalizedItem {
  productId: string | null;
  productName: string;
  quantity: number;
  unitPrice: number;
  costPrice: number;
  subtotal: number;
}

interface NormalizedOrder {
  id: string;
  source: "agent" | "branch";
  date: Date;
  status: string;
  branchId: string;
  branchName: string;
  agentId: string | null;
  agentName: string | null;
  customerKey: string | null;
  subtotal: number;
  discount: number;
  totalAmount: number;
  items: NormalizedItem[];
}

function inManilaParts(date: Date) {
  const fmt = new Intl.DateTimeFormat("en-CA", {
    timeZone: TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  const parts = fmt.formatToParts(date);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return { year: Number(get("year")), month: Number(get("month")), day: Number(get("day")) };
}

function manilaDateString(date: Date): string {
  const p = inManilaParts(date);
  return `${p.year}-${String(p.month).padStart(2, "0")}-${String(p.day).padStart(2, "0")}`;
}

function startOfManilaDayUtc(dateStr: string): Date {
  // Manila is UTC+8, no DST.
  return new Date(`${dateStr}T00:00:00.000+08:00`);
}
function endOfManilaDayUtc(dateStr: string): Date {
  return new Date(`${dateStr}T23:59:59.999+08:00`);
}

function parseDateInput(value: Date | undefined, fallback: Date): Date {
  return value ?? fallback;
}

function resolveRange(query: ReportsQueryDto): { dateFrom: Date; dateTo: Date } {
  const now = new Date();
  const nowManila = manilaDateString(now);
  const defaultFrom = new Date(startOfManilaDayUtc(nowManila));
  defaultFrom.setUTCDate(defaultFrom.getUTCDate() - 29); // default 30 days
  const fromStr = query.dateFrom ? manilaDateString(query.dateFrom) : manilaDateString(defaultFrom);
  const toStr = query.dateTo ? manilaDateString(query.dateTo) : nowManila;
  const dateFrom = startOfManilaDayUtc(fromStr);
  const dateTo = endOfManilaDayUtc(toStr);
  if (dateFrom > dateTo) throw Errors.badRequest("The start date must be before the end date");
  return { dateFrom, dateTo };
}

function previousRange(dateFrom: Date, dateTo: Date): { dateFrom: Date; dateTo: Date } {
  const duration = dateTo.getTime() - dateFrom.getTime() + 1;
  const prevTo = new Date(dateFrom.getTime() - 1);
  const prevFrom = new Date(prevTo.getTime() - duration + 1);
  return { dateFrom: prevFrom, dateTo: prevTo };
}

function pctChange(current: number, previous: number): number | null {
  if (previous === 0) return current === 0 ? 0 : null;
  return ((current - previous) / Math.abs(previous)) * 100;
}

function metric(value: number, previousValue: number): ComparisonMetric {
  return { value, previousValue, changePercent: pctChange(value, previousValue) };
}

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

function isRevenueOrder(order: NormalizedOrder): boolean {
  if (order.source === "agent") return REVENUE_BOOKING_STATUSES.has(order.status);
  return REVENUE_BRANCH_ORDER_STATUSES.has(order.status);
}

function normalizeBooking(b: any): NormalizedOrder {
  const items: NormalizedItem[] = (b.items ?? []).map((it: any) => {
    const quantity = Number(it.quantity ?? 0);
    const unitPrice = Number(it.unitPrice ?? 0);
    const costPrice = Number(it.costPrice ?? it.product?.costPrice ?? 0);
    const subtotal = Number(it.subtotal ?? quantity * unitPrice);
    return {
      productId: it.productId ?? null,
      productName: String(it.productName ?? it.product?.name ?? "Unknown product"),
      quantity,
      unitPrice,
      costPrice,
      subtotal,
    };
  });
  return {
    id: b.id,
    source: "agent",
    date: new Date(b.bookingDate ?? b.createdAt),
    status: String(b.status),
    branchId: b.branchId,
    branchName: b.branchName ?? "Unknown branch",
    agentId: b.agentId ?? null,
    agentName: b.agentName ?? "Unassigned agent",
    customerKey: b.customerId ?? b.customerName ?? b.id,
    subtotal: Number(b.subtotal ?? 0),
    discount: Number(b.discount ?? 0),
    totalAmount: Number(b.totalAmount ?? 0),
    items,
  };
}

function normalizeBranchOrder(o: any): NormalizedOrder {
  const items: NormalizedItem[] = (o.items ?? []).map((it: any) => {
    const quantity = Number(it.quantity ?? 0);
    const unitPrice = Number(it.unitPrice ?? 0);
    const costPrice = Number(it.costPrice ?? it.product?.costPrice ?? 0);
    const subtotal = Number(it.subtotal ?? quantity * unitPrice);
    return {
      productId: it.productId ?? null,
      productName: String(it.productName ?? it.product?.name ?? "Unknown product"),
      quantity,
      unitPrice,
      costPrice,
      subtotal,
    };
  });
  return {
    id: o.id,
    source: "branch",
    date: new Date(o.orderDate ?? o.createdAt),
    status: String(o.status),
    branchId: o.branchId,
    branchName: o.branchName ?? "Unknown branch",
    agentId: null,
    agentName: null,
    customerKey: o.branchId ? `branch:${o.branchId}` : o.id,
    subtotal: Number(o.subtotal ?? 0),
    discount: Number(o.discount ?? 0),
    totalAmount: Number(o.totalAmount ?? 0),
    items,
  };
}

function orderMatchesFilters(order: NormalizedOrder, query: ReportsQueryDto): boolean {
  if (query.orderType === "agent" && order.source !== "agent") return false;
  if (query.orderType === "branch" && order.source !== "branch") return false;
  if (query.branchId && order.branchId !== query.branchId) return false;
  if (query.agentId && order.agentId !== query.agentId) return false;
  if (query.productId && !order.items.some((i) => i.productId === query.productId)) return false;
  return true;
}

type ProductInfo = { categoryId: string | null; image: string | null };

function itemMatchesCategory(item: NormalizedItem, categoryId: string | undefined, productInfoMap: Map<string, ProductInfo>) {
  if (!categoryId) return true;
  if (!item.productId) return false;
  return productInfoMap.get(item.productId)?.categoryId === categoryId;
}

async function fetchOrders(dateFrom: Date, dateTo: Date, query: ReportsQueryDto): Promise<NormalizedOrder[]> {
  const includeAgent = query.orderType !== "branch";
  const includeBranch = query.orderType !== "agent";

  const bookingWhere: Prisma.BookingWhereInput = {
    bookingDate: { gte: dateFrom, lte: dateTo },
    ...(query.branchId ? { branchId: query.branchId } : {}),
    ...(query.agentId ? { agentId: query.agentId } : {}),
    ...(query.productId ? { items: { some: { productId: query.productId } } } : {}),
    ...(query.categoryId ? { items: { some: { product: { categoryId: query.categoryId } } } } : {}),
  };
  const branchWhere: Prisma.BranchOrderWhereInput = {
    orderDate: { gte: dateFrom, lte: dateTo },
    ...(query.branchId ? { branchId: query.branchId } : {}),
    ...(query.productId ? { items: { some: { productId: query.productId } } } : {}),
    ...(query.categoryId ? { items: { some: { product: { categoryId: query.categoryId } } } } : {}),
  };

  const [bookings, branchOrders] = await Promise.all([
    includeAgent
      ? prisma.booking.findMany({
          where: bookingWhere,
          include: { items: { include: { product: { select: { costPrice: true, categoryId: true } } } } },
        })
      : Promise.resolve([]),
    includeBranch && !query.agentId // agent filter excludes branch orders
      ? prisma.branchOrder.findMany({
          where: branchWhere,
          include: { items: { include: { product: { select: { costPrice: true, categoryId: true } } } } },
        })
      : Promise.resolve([]),
  ]);

  const normalized: NormalizedOrder[] = [
    ...bookings.map(normalizeBooking),
    ...branchOrders.map(normalizeBranchOrder),
  ];
  return normalized.filter((o) => orderMatchesFilters(o, query));
}

function periodKey(date: Date, period: ReportsQueryDto["period"]): string {
  const m = inManilaParts(date);
  if (period === "daily") return `${m.year}-${String(m.month).padStart(2, "0")}-${String(m.day).padStart(2, "0")}`;
  if (period === "weekly") {
    const d = new Date(Date.UTC(m.year, m.month - 1, m.day));
    const day = d.getUTCDay() || 7;
    d.setUTCDate(d.getUTCDate() - day + 1);
    return `${d.getUTCFullYear()}-W${String(getIsoWeek(d)).padStart(2, "0")}`;
  }
  if (period === "yearly") return String(m.year);
  return `${m.year}-${String(m.month).padStart(2, "0")}`;
}

function getIsoWeek(d: Date): number {
  const date = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  date.setUTCDate(date.getUTCDate() + 4 - (date.getUTCDay() || 7));
  const yearStart = new Date(Date.UTC(date.getUTCFullYear(), 0, 1));
  return Math.ceil((((date.getTime() - yearStart.getTime()) / 86400000) + 1) / 7);
}

function periodLabel(key: string, period: ReportsQueryDto["period"]): string {
  if (period === "daily") {
    const [ys, ms, ds] = key.split("-");
    const y = Number(ys), m = Number(ms), d = Number(ds);
    return new Intl.DateTimeFormat("en-PH", { month: "short", day: "numeric", timeZone: TZ }).format(new Date(Date.UTC(y, m - 1, d, 0, 0, 0)));
  }
  if (period === "weekly") return key;
  if (period === "yearly") return key;
  const [ys, ms] = key.split("-");
  const y = Number(ys), m = Number(ms);
  return new Intl.DateTimeFormat("en-US", { month: "short", year: "2-digit", timeZone: "UTC" }).format(new Date(Date.UTC(y, m - 1, 1)));
}

function buildPeriodKeys(dateFrom: Date, dateTo: Date, period: ReportsQueryDto["period"]): string[] {
  const keys: string[] = [];
  const cursor = new Date(dateFrom);
  const seen = new Set<string>();
  while (cursor <= dateTo) {
    const k = periodKey(cursor, period);
    if (!seen.has(k)) { seen.add(k); keys.push(k); }
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  const endKey = periodKey(dateTo, period);
  if (!seen.has(endKey)) keys.push(endKey);
  return keys;
}

function filterItemsForFinancials(items: NormalizedItem[], query: ReportsQueryDto, productInfoMap: Map<string, ProductInfo>) {
  return items.filter((it) => {
    if (query.productId && it.productId !== query.productId) return false;
    if (query.categoryId) {
      if (!it.productId) return false;
      if (productInfoMap.get(it.productId)?.categoryId !== query.categoryId) return false;
    }
    return true;
  });
}

function computeFinancials(orders: NormalizedOrder[], query: ReportsQueryDto, productInfoMap: Map<string, ProductInfo>) {
  let grossSales = 0;
  let discounts = 0;
  let costOfGoodsSold = 0;
  let totalProductsSold = 0;
  let revenueOrders = 0;
  for (const order of orders) {
    if (!isRevenueOrder(order)) continue;
    const items = filterItemsForFinancials(order.items, query, productInfoMap);
    if (items.length === 0) continue;
    const itemsGross = items.reduce((s, i) => s + i.subtotal, 0);
    const itemsCost = items.reduce((s, i) => s + i.costPrice * i.quantity, 0);
    const itemsQty = items.reduce((s, i) => s + i.quantity, 0);
    // Allocate discount proportionally to included items' gross share of order subtotal
    const orderSubtotal = order.subtotal || itemsGross;
    const discountShare = orderSubtotal > 0 ? (order.discount * (itemsGross / orderSubtotal)) : 0;
    grossSales += itemsGross;
    discounts += discountShare;
    costOfGoodsSold += itemsCost;
    totalProductsSold += itemsQty;
    revenueOrders += 1;
  }
  const netSales = Math.max(0, grossSales - discounts);
  const grossProfit = netSales - costOfGoodsSold;
  const netProfitMargin = netSales > 0 ? (grossProfit / netSales) * 100 : 0;
  return {
    revenueOrders,
    totalProductsSold,
    grossSales: round2(grossSales),
    discounts: round2(discounts),
    returns: 0,
    netSales: round2(netSales),
    costOfGoodsSold: round2(costOfGoodsSold),
    grossProfit: round2(grossProfit),
    netProfitMargin: round2(netProfitMargin),
  };
}

async function buildProductInfoMap(orders: NormalizedOrder[]): Promise<Map<string, ProductInfo>> {
  const ids = Array.from(new Set(orders.flatMap((o) => o.items.map((i) => i.productId).filter(Boolean) as string[])));
  if (ids.length === 0) return new Map();
  const products = await prisma.product.findMany({ where: { id: { in: ids } }, select: { id: true, categoryId: true, image: true } });
  return new Map(products.map((p) => [p.id, { categoryId: p.categoryId ?? null, image: p.image ?? null }]));
}

export async function generateReports(query: ReportsQueryDto, actorRole: ActorRole = "ADMIN"): Promise<ReportsBundle> {
  const canViewFinancials = actorRole === "SUPER_ADMIN" || actorRole === "ADMIN";
  // Sensitive financial details (cost/profit) are restricted to SUPER_ADMIN per request.
  const canViewSensitiveFinancials = actorRole === "SUPER_ADMIN";

  const { dateFrom, dateTo } = resolveRange(query);
  const prev = previousRange(dateFrom, dateTo);
  const [orders, prevOrders] = await Promise.all([fetchOrders(dateFrom, dateTo, query), fetchOrders(prev.dateFrom, prev.dateTo, query)]);

  const [productInfoMap, prevProductInfoMap] = await Promise.all([
    buildProductInfoMap(orders),
    buildProductInfoMap(prevOrders),
  ]);

  const currFin = computeFinancials(orders, query, productInfoMap);
  const prevFin = computeFinancials(prevOrders, query, prevProductInfoMap);

  const agentOrdersAll = orders.filter((o) => o.source === "agent");
  const branchOrdersAll = orders.filter((o) => o.source === "branch");
  const prevAgentOrdersAll = prevOrders.filter((o) => o.source === "agent");
  const prevBranchOrdersAll = prevOrders.filter((o) => o.source === "branch");
  const revenueOrders = orders.filter(isRevenueOrder);
  const prevRevenueOrders = prevOrders.filter(isRevenueOrder);

  const overview: OverviewStats = {
    totalOrders: metric(revenueOrders.length, prevRevenueOrders.length),
    agentOrders: metric(agentOrdersAll.filter(isRevenueOrder).length, prevAgentOrdersAll.filter(isRevenueOrder).length),
    branchOrders: metric(branchOrdersAll.filter(isRevenueOrder).length, prevBranchOrdersAll.filter(isRevenueOrder).length),
    totalProductsSold: metric(currFin.totalProductsSold, prevFin.totalProductsSold),
    grossSales: metric(currFin.grossSales, prevFin.grossSales),
    costOfGoodsSold: canViewSensitiveFinancials ? metric(currFin.costOfGoodsSold, prevFin.costOfGoodsSold) : null,
    grossProfit: canViewSensitiveFinancials ? metric(currFin.grossProfit, prevFin.grossProfit) : null,
    profitMargin: canViewSensitiveFinancials ? metric(currFin.netProfitMargin, prevFin.netProfitMargin) : null,
  };

  // Sales analytics points
  const keys = buildPeriodKeys(dateFrom, dateTo, query.period);
  const pointMap = new Map<string, SalesPoint>();
  for (const k of keys) pointMap.set(k, { label: periodLabel(k, query.period), periodStart: k, allOrders: 0, agentOrders: 0, branchOrders: 0 });
  for (const order of revenueOrders) {
    const k = periodKey(order.date, query.period);
    const p = pointMap.get(k);
    if (!p) continue;
    const items = filterItemsForFinancials(order.items, query, productInfoMap);
    if (items.length === 0) continue;
    const gross = items.reduce((s, i) => s + i.subtotal, 0);
    const orderSubtotal = order.subtotal || gross;
    const discountShare = orderSubtotal > 0 ? (order.discount * (gross / orderSubtotal)) : 0;
    const net = Math.max(0, gross - discountShare);
    p.allOrders = round2(p.allOrders + net);
    if (order.source === "agent") p.agentOrders = round2(p.agentOrders + net);
    if (order.source === "branch") p.branchOrders = round2(p.branchOrders + net);
  }
  const salesPoints = keys.map((k) => pointMap.get(k)!);

  const financial: FinancialSummary = {
    grossSales: currFin.grossSales,
    discounts: currFin.discounts,
    returns: currFin.returns,
    netSales: currFin.netSales,
    costOfGoodsSold: canViewSensitiveFinancials ? currFin.costOfGoodsSold : null,
    grossProfit: canViewSensitiveFinancials ? currFin.grossProfit : null,
    netProfitMargin: canViewSensitiveFinancials ? currFin.netProfitMargin : null,
  };

  const summarizeType = (source: "agent" | "branch"): OrderTypeSummary => {
    const srcOrders = revenueOrders.filter((o) => o.source === source);
    let revenue = 0; let cost = 0;
    for (const order of srcOrders) {
      const items = filterItemsForFinancials(order.items, query, productInfoMap);
      if (items.length === 0) continue;
      const gross = items.reduce((s, i) => s + i.subtotal, 0);
      const orderSubtotal = order.subtotal || gross;
      const discountShare = orderSubtotal > 0 ? (order.discount * (gross / orderSubtotal)) : 0;
      revenue += Math.max(0, gross - discountShare);
      cost += items.reduce((s, i) => s + i.costPrice * i.quantity, 0);
    }
    revenue = round2(revenue); cost = round2(cost);
    return {
      orderType: source,
      orders: srcOrders.length,
      revenue,
      costOfGoodsSold: canViewSensitiveFinancials ? cost : null,
      grossProfit: canViewSensitiveFinancials ? round2(revenue - cost) : null,
    };
  };

  const orderTypeSummaries = [summarizeType("agent"), summarizeType("branch")];

  // Top products
  const productAgg = new Map<string, TopProductRow>();
  for (const order of revenueOrders) {
    const items = filterItemsForFinancials(order.items, query, productInfoMap);
    const orderSubtotal = order.subtotal || items.reduce((s, i) => s + i.subtotal, 0);
    for (const item of items) {
      const key = item.productId ?? `name:${item.productName}`;
      const row = productAgg.get(key) ?? {
        productId: item.productId,
        productName: item.productName,
        image: item.productId ? (productInfoMap.get(item.productId)?.image ?? null) : null,
        quantitySold: 0,
        costPrice: canViewSensitiveFinancials ? item.costPrice : null,
        sellingPrice: item.unitPrice,
        totalSales: 0,
        totalCost: canViewSensitiveFinancials ? 0 : null,
        grossProfit: canViewSensitiveFinancials ? 0 : null,
        profitMargin: canViewSensitiveFinancials ? 0 : null,
      };
      const gross = item.subtotal;
      const discountShare = orderSubtotal > 0 ? (order.discount * (gross / orderSubtotal)) : 0;
      const net = Math.max(0, gross - discountShare);
      const cost = item.costPrice * item.quantity;
      row.quantitySold += item.quantity;
      row.totalSales = round2(row.totalSales + net);
      if (canViewSensitiveFinancials) {
        row.totalCost = round2((row.totalCost ?? 0) + cost);
        row.grossProfit = round2(row.totalSales - (row.totalCost ?? 0));
        row.profitMargin = row.totalSales > 0 ? round2(((row.grossProfit ?? 0) / row.totalSales) * 100) : 0;
        row.costPrice = item.costPrice; // last known/historical in period
      }
      row.sellingPrice = item.unitPrice;
      productAgg.set(key, row);
    }
  }
  const topProducts = Array.from(productAgg.values()).sort((a, b) => b.totalSales - a.totalSales).slice(0, 20);

  const rank = (source: "agent" | "branch"): RankingRow[] => {
    const map = new Map<string, RankingRow>();
    for (const order of orders.filter((o) => o.source === source)) {
      const id = source === "agent" ? (order.agentId ?? order.agentName ?? "unknown") : order.branchId;
      const name = source === "agent" ? (order.agentName ?? "Unassigned agent") : order.branchName;
      const row = map.get(id) ?? { id: source === "agent" ? order.agentId : order.branchId, name, orders: 0, completedOrders: 0, revenue: 0, costOfGoodsSold: canViewSensitiveFinancials ? 0 : null, grossProfit: canViewSensitiveFinancials ? 0 : null, profitMargin: canViewSensitiveFinancials ? 0 : null };
      row.orders += 1;
      if (isRevenueOrder(order)) {
        const items = filterItemsForFinancials(order.items, query, productInfoMap);
        if (items.length > 0) {
          row.completedOrders += 1;
          const gross = items.reduce((s, i) => s + i.subtotal, 0);
          const orderSubtotal = order.subtotal || gross;
          const discountShare = orderSubtotal > 0 ? (order.discount * (gross / orderSubtotal)) : 0;
          const net = Math.max(0, gross - discountShare);
          const cost = items.reduce((s, i) => s + i.costPrice * i.quantity, 0);
          row.revenue = round2(row.revenue + net);
          if (canViewSensitiveFinancials) {
            row.costOfGoodsSold = round2((row.costOfGoodsSold ?? 0) + cost);
            row.grossProfit = round2(row.revenue - (row.costOfGoodsSold ?? 0));
            row.profitMargin = row.revenue > 0 ? round2(((row.grossProfit ?? 0) / row.revenue) * 100) : 0;
          }
        }
      }
      map.set(id, row);
    }
    return Array.from(map.values()).sort((a, b) => b.revenue - a.revenue || b.completedOrders - a.completedOrders);
  };

  const agentRankings = rank("agent");
  const branchRankings = rank("branch");

  // Backward-compat + inventory/low stock
  const bookingsByStatusMap = new Map<string, number>();
  for (const o of agentOrdersAll) bookingsByStatusMap.set(String(o.status), (bookingsByStatusMap.get(String(o.status)) ?? 0) + 1);
  const bookingsByStatus = Array.from(bookingsByStatusMap.entries()).map(([status, count]) => ({ status: status.replace(/_/g, " ").toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase()), count })).sort((a,b)=>b.count-a.count);

  const monthlyKeys = buildPeriodKeys(dateFrom, dateTo, "monthly");
  const vol = new Map<string, number>(); const rev = new Map<string, number>();
  for (const k of monthlyKeys) { vol.set(k, 0); rev.set(k, 0); }
  for (const o of agentOrdersAll) { const k = periodKey(o.date, "monthly"); if (vol.has(k)) vol.set(k, (vol.get(k) ?? 0) + 1); }
  for (const o of agentOrdersAll.filter(isRevenueOrder)) {
    const k = periodKey(o.date, "monthly"); if (!rev.has(k)) continue;
    const items = filterItemsForFinancials(o.items, query, productInfoMap);
    const gross = items.reduce((s, i) => s + i.subtotal, 0);
    const orderSubtotal = o.subtotal || gross;
    const discountShare = orderSubtotal > 0 ? (o.discount * (gross / orderSubtotal)) : 0;
    rev.set(k, round2((rev.get(k) ?? 0) + Math.max(0, gross - discountShare)));
  }

  const inventoryRows = await prisma.product.findMany({
    where: { status: { not: "INACTIVE" }, ...(query.categoryId ? { categoryId: query.categoryId } : {}) },
    include: { category: { select: { name: true } } },
  });
  const invMap = new Map<string, number>();
  for (const p of inventoryRows) {
    const cat = p.category?.name ?? "Uncategorized";
    invMap.set(cat, round2((invMap.get(cat) ?? 0) + Number(p.stockQuantity ?? 0) * Number(p.costPrice ?? 0)));
  }
  const inventoryByCategory = Array.from(invMap.entries()).map(([category, value]) => ({ category, value })).filter((r) => r.value > 0).sort((a,b)=>b.value-a.value);
  const lowStockProducts = inventoryRows.filter((p) => Number(p.stockQuantity ?? 0) <= Number(p.minimumStockLevel ?? 0)).map((p) => ({ name: p.name, sku: p.sku, stock: Number(p.stockQuantity ?? 0), minimum: Number(p.minimumStockLevel ?? 0) })).sort((a,b)=>a.stock-b.stock).slice(0,20);

  const uniqueCustomers = new Set(agentOrdersAll.map((o) => o.customerKey).filter(Boolean)).size;
  const pendingBookings = agentOrdersAll.filter((o) => ["PENDING","ACCEPTED","ASSIGNED","ADMIN_ACCEPTED","REVIEW_ORDER","CONFIRMED","PROCESSING","READY"].includes(o.status)).length;
  const completedBookings = agentOrdersAll.filter((o) => isRevenueOrder(o)).length;

  return {
    generatedAt: new Date().toISOString(),
    filters: {
      dateFrom: dateFrom.toISOString(),
      dateTo: dateTo.toISOString(),
      branchId: query.branchId ?? null,
      agentId: query.agentId ?? null,
      productId: query.productId ?? null,
      categoryId: query.categoryId ?? null,
      orderType: query.orderType ?? "all",
      period: query.period ?? "monthly",
    },
    permissions: { canViewFinancials: canViewSensitiveFinancials },
    overview,
    salesAnalytics: {
      period: query.period ?? "monthly",
      points: salesPoints,
      totals: {
        allOrders: round2(salesPoints.reduce((s, p) => s + p.allOrders, 0)),
        agentOrders: round2(salesPoints.reduce((s, p) => s + p.agentOrders, 0)),
        branchOrders: round2(salesPoints.reduce((s, p) => s + p.branchOrders, 0)),
      },
    },
    financial,
    orderComparison: {
      agentOrders: agentOrdersAll.filter(isRevenueOrder).length,
      branchOrders: branchOrdersAll.filter(isRevenueOrder).length,
    },
    orderTypeSummaries,
    topProducts,
    agentRankings,
    branchRankings,
    summary: {
      totalBookings: agentOrdersAll.length,
      completedBookings,
      pendingBookings,
      totalRevenue: round2(agentOrdersAll.filter(isRevenueOrder).reduce((s, o) => {
        const items = filterItemsForFinancials(o.items, query, productInfoMap);
        const gross = items.reduce((x, i) => x + i.subtotal, 0);
        const orderSubtotal = o.subtotal || gross;
        const ds = orderSubtotal > 0 ? (o.discount * (gross / orderSubtotal)) : 0;
        return s + Math.max(0, gross - ds);
      }, 0)),
      uniqueCustomers,
    },
    bookingVolumeMonthly: monthlyKeys.map((k) => ({ month: periodLabel(k, "monthly"), count: vol.get(k) ?? 0 })),
    bookingRevenueMonthly: monthlyKeys.map((k) => ({ month: periodLabel(k, "monthly"), revenue: rev.get(k) ?? 0 })),
    bookingsByStatus,
    inventoryByCategory,
    branchPerformance: branchRankings.map((b) => ({ branch: b.name, bookings: b.orders, completed: b.completedOrders, revenue: b.revenue })),
    agentPerformance: agentRankings.map((a) => ({ agent: a.name, bookings: a.orders, completed: a.completedOrders, revenue: a.revenue })),
    lowStockProducts,
  };
}

function fmtMoney(n: number | null | undefined): string {
  if (n === null || n === undefined) return "N/A";
  return new Intl.NumberFormat("en-PH", { style: "currency", currency: "PHP" }).format(n);
}
function fmtNum(n: number | null | undefined): string {
  if (n === null || n === undefined) return "N/A";
  return new Intl.NumberFormat("en-PH").format(n);
}
function fmtPct(n: number | null | undefined): string {
  if (n === null || n === undefined) return "N/A";
  return `${n.toFixed(2)}%`;
}

function csvEscape(value: unknown): string {
  const s = value === null || value === undefined ? "" : String(value);
  if (/[",\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}
function csvSection(title: string, headers: string[], rows: unknown[][]): string {
  return [title, headers.map(csvEscape).join(","), ...rows.map((r) => r.map(csvEscape).join(",")), ""].join("\n");
}

function buildCsv(data: ReportsBundle, report: string): string {
  const include = (s: string) => report === "all" || report === s || (report === "bookings" && s === "sales");
  const sections: string[] = [];
  sections.push(csvSection("Report Metadata", ["Generated At", "Date From", "Date To", "Order Type", "Period"], [[data.generatedAt, data.filters.dateFrom, data.filters.dateTo, data.filters.orderType, data.filters.period]]));

  if (include("overview")) {
    const o = data.overview;
    sections.push(csvSection("Overview", ["Metric", "Value", "Previous", "Change %"], [
      ["Total Orders", o.totalOrders.value, o.totalOrders.previousValue, o.totalOrders.changePercent],
      ["Agent Orders", o.agentOrders.value, o.agentOrders.previousValue, o.agentOrders.changePercent],
      ["Branch Orders", o.branchOrders.value, o.branchOrders.previousValue, o.branchOrders.changePercent],
      ["Total Products Sold", o.totalProductsSold.value, o.totalProductsSold.previousValue, o.totalProductsSold.changePercent],
      ["Gross Sales", o.grossSales.value, o.grossSales.previousValue, o.grossSales.changePercent],
      ["Cost of Goods Sold", o.costOfGoodsSold?.value ?? "N/A", o.costOfGoodsSold?.previousValue ?? "N/A", o.costOfGoodsSold?.changePercent ?? "N/A"],
      ["Gross Profit", o.grossProfit?.value ?? "N/A", o.grossProfit?.previousValue ?? "N/A", o.grossProfit?.changePercent ?? "N/A"],
      ["Profit Margin", o.profitMargin?.value ?? "N/A", o.profitMargin?.previousValue ?? "N/A", o.profitMargin?.changePercent ?? "N/A"],
    ]));
  }
  if (include("sales")) {
    sections.push(csvSection("Sales Analytics", ["Period", "All Orders", "Agent Orders", "Branch Orders"], data.salesAnalytics.points.map((p) => [p.label, p.allOrders, p.agentOrders, p.branchOrders])));
  }
  if (include("financial")) {
    const f = data.financial;
    sections.push(csvSection("Financial Summary", ["Metric", "Value"], [
      ["Gross Sales", f.grossSales], ["Discounts", f.discounts], ["Returns", f.returns], ["Net Sales", f.netSales],
      ["Cost of Goods Sold", f.costOfGoodsSold ?? "N/A"], ["Gross Profit", f.grossProfit ?? "N/A"],
      ["Profit Margin %", f.netProfitMargin ?? "N/A"],
    ]));
  }
  if (include("agents")) {
    sections.push(csvSection("Agent Performance", ["Agent", "Orders", "Completed", "Revenue", "COGS", "Gross Profit", "Margin %"], data.agentRankings.map((r) => [r.name, r.orders, r.completedOrders, r.revenue, r.costOfGoodsSold ?? "N/A", r.grossProfit ?? "N/A", r.profitMargin ?? "N/A"])));
  }
  if (include("branches")) {
    sections.push(csvSection("Branch Performance", ["Branch", "Orders", "Completed", "Revenue", "COGS", "Gross Profit", "Margin %"], data.branchRankings.map((r) => [r.name, r.orders, r.completedOrders, r.revenue, r.costOfGoodsSold ?? "N/A", r.grossProfit ?? "N/A", r.profitMargin ?? "N/A"])));
  }
  if (include("inventory") || report === "all") {
    sections.push(csvSection("Top Selling Products", ["Product", "Qty Sold", "Cost Price", "Selling Price", "Total Sales", "Total Cost", "Gross Profit", "Margin %"], data.topProducts.map((p) => [p.productName, p.quantitySold, p.costPrice ?? "N/A", p.sellingPrice, p.totalSales, p.totalCost ?? "N/A", p.grossProfit ?? "N/A", p.profitMargin ?? "N/A"])));
    sections.push(csvSection("Low Stock Products", ["Product", "SKU", "Stock", "Minimum"], data.lowStockProducts.map((p) => [p.name, p.sku, p.stock, p.minimum])));
  }
  return sections.join("\n");
}

function addSheet(wb: ExcelJS.Workbook, name: string, headers: string[], rows: unknown[][]) {
  const ws = wb.addWorksheet(name);
  ws.addRow(headers);
  rows.forEach((r) => ws.addRow(r));
  ws.getRow(1).font = { bold: true };
  ws.columns.forEach((c) => { c.width = Math.max(14, String(c.header ?? "").length + 2); });
}

function buildExcel(data: ReportsBundle, report: string): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  const include = (s: string) => report === "all" || report === s || (report === "bookings" && s === "sales");
  addSheet(wb, "Metadata", ["Generated At", "Date From", "Date To", "Order Type", "Period"], [[data.generatedAt, data.filters.dateFrom, data.filters.dateTo, data.filters.orderType, data.filters.period]]);
  if (include("overview")) {
    const o = data.overview;
    addSheet(wb, "Overview", ["Metric", "Value", "Previous", "Change %"], [
      ["Total Orders", o.totalOrders.value, o.totalOrders.previousValue, o.totalOrders.changePercent],
      ["Agent Orders", o.agentOrders.value, o.agentOrders.previousValue, o.agentOrders.changePercent],
      ["Branch Orders", o.branchOrders.value, o.branchOrders.previousValue, o.branchOrders.changePercent],
      ["Total Products Sold", o.totalProductsSold.value, o.totalProductsSold.previousValue, o.totalProductsSold.changePercent],
      ["Gross Sales", o.grossSales.value, o.grossSales.previousValue, o.grossSales.changePercent],
      ["Cost of Goods Sold", o.costOfGoodsSold?.value ?? "N/A", o.costOfGoodsSold?.previousValue ?? "N/A", o.costOfGoodsSold?.changePercent ?? "N/A"],
      ["Gross Profit", o.grossProfit?.value ?? "N/A", o.grossProfit?.previousValue ?? "N/A", o.grossProfit?.changePercent ?? "N/A"],
      ["Profit Margin", o.profitMargin?.value ?? "N/A", o.profitMargin?.previousValue ?? "N/A", o.profitMargin?.changePercent ?? "N/A"],
    ]);
  }
  if (include("sales")) addSheet(wb, "Sales Analytics", ["Period", "All Orders", "Agent Orders", "Branch Orders"], data.salesAnalytics.points.map((p) => [p.label, p.allOrders, p.agentOrders, p.branchOrders]));
  if (include("financial")) {
    const f = data.financial;
    addSheet(wb, "Financial", ["Metric", "Value"], [["Gross Sales", f.grossSales], ["Discounts", f.discounts], ["Returns", f.returns], ["Net Sales", f.netSales], ["Cost of Goods Sold", f.costOfGoodsSold ?? "N/A"], ["Gross Profit", f.grossProfit ?? "N/A"], ["Profit Margin %", f.netProfitMargin ?? "N/A"]]);
  }
  if (include("agents")) addSheet(wb, "Agents", ["Agent", "Orders", "Completed", "Revenue", "COGS", "Gross Profit", "Margin %"], data.agentRankings.map((r) => [r.name, r.orders, r.completedOrders, r.revenue, r.costOfGoodsSold ?? "N/A", r.grossProfit ?? "N/A", r.profitMargin ?? "N/A"]));
  if (include("branches")) addSheet(wb, "Branches", ["Branch", "Orders", "Completed", "Revenue", "COGS", "Gross Profit", "Margin %"], data.branchRankings.map((r) => [r.name, r.orders, r.completedOrders, r.revenue, r.costOfGoodsSold ?? "N/A", r.grossProfit ?? "N/A", r.profitMargin ?? "N/A"]));
  if (include("inventory") || report === "all") {
    addSheet(wb, "Top Products", ["Product", "Qty Sold", "Cost Price", "Selling Price", "Total Sales", "Total Cost", "Gross Profit", "Margin %"], data.topProducts.map((p) => [p.productName, p.quantitySold, p.costPrice ?? "N/A", p.sellingPrice, p.totalSales, p.totalCost ?? "N/A", p.grossProfit ?? "N/A", p.profitMargin ?? "N/A"]));
    addSheet(wb, "Low Stock", ["Product", "SKU", "Stock", "Minimum"], data.lowStockProducts.map((p) => [p.name, p.sku, p.stock, p.minimum]));
  }
  return wb.xlsx.writeBuffer().then((b) => Buffer.from(b));
}

function buildPdf(data: ReportsBundle, report: string): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin: 36, size: "A4" });
    const chunks: Buffer[] = [];
    doc.on("data", (c) => chunks.push(c as Buffer));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);
    const include = (s: string) => report === "all" || report === s || (report === "bookings" && s === "sales");
    doc.fontSize(18).text("AGRIVET Analytics & Reports", { align: "left" });
    doc.moveDown(0.3);
    doc.fontSize(9).fillColor("#555").text(`Generated: ${new Date(data.generatedAt).toLocaleString("en-PH", { timeZone: TZ })}`);
    doc.text(`Range: ${data.filters.dateFrom} to ${data.filters.dateTo} | Order type: ${data.filters.orderType} | Period: ${data.filters.period}`);
    doc.moveDown();
    const section = (title: string) => { doc.moveDown(0.5); doc.fontSize(12).fillColor("#111").text(title); doc.moveDown(0.2); doc.fontSize(9).fillColor("#222"); };
    if (include("overview")) {
      section("Overview");
      const o = data.overview;
      const rows = [
        ["Total Orders", fmtNum(o.totalOrders.value), fmtPct(o.totalOrders.changePercent)],
        ["Agent Orders", fmtNum(o.agentOrders.value), fmtPct(o.agentOrders.changePercent)],
        ["Branch Orders", fmtNum(o.branchOrders.value), fmtPct(o.branchOrders.changePercent)],
        ["Gross Sales", fmtMoney(o.grossSales.value), fmtPct(o.grossSales.changePercent)],
        ["COGS", fmtMoney(o.costOfGoodsSold?.value), fmtPct(o.costOfGoodsSold?.changePercent)],
        ["Gross Profit", fmtMoney(o.grossProfit?.value), fmtPct(o.grossProfit?.changePercent)],
        ["Profit Margin", fmtPct(o.profitMargin?.value), fmtPct(o.profitMargin?.changePercent)],
      ];
      rows.forEach((r) => doc.text(`${r[0]}: ${r[1]} (${r[2]} vs prev)`));
    }
    if (include("financial")) {
      section("Financial Summary");
      const f = data.financial;
      [["Gross Sales", fmtMoney(f.grossSales)], ["Discounts", fmtMoney(f.discounts)], ["Net Sales", fmtMoney(f.netSales)], ["COGS", fmtMoney(f.costOfGoodsSold)], ["Gross Profit", fmtMoney(f.grossProfit)], ["Profit Margin", fmtPct(f.netProfitMargin)]].forEach(([k,v]) => doc.text(`${k}: ${v}`));
    }
    if (include("agents")) {
      section("Agent Performance");
      data.agentRankings.slice(0, 15).forEach((r) => doc.text(`${r.name} - Orders: ${r.orders}, Completed: ${r.completedOrders}, Revenue: ${fmtMoney(r.revenue)}, Profit: ${fmtMoney(r.grossProfit)}`));
    }
    if (include("branches")) {
      section("Branch Performance");
      data.branchRankings.slice(0, 15).forEach((r) => doc.text(`${r.name} - Orders: ${r.orders}, Completed: ${r.completedOrders}, Revenue: ${fmtMoney(r.revenue)}, Profit: ${fmtMoney(r.grossProfit)}`));
    }
    if (include("sales")) {
      section("Sales Analytics");
      data.salesAnalytics.points.slice(-12).forEach((p) => doc.text(`${p.label}: All ${fmtMoney(p.allOrders)} | Agent ${fmtMoney(p.agentOrders)} | Branch ${fmtMoney(p.branchOrders)}`));
    }
    if (include("inventory") || report === "all") {
      section("Top Selling Products");
      data.topProducts.slice(0, 15).forEach((p) => doc.text(`${p.productName} - Qty: ${p.quantitySold}, Sales: ${fmtMoney(p.totalSales)}, Profit: ${fmtMoney(p.grossProfit)}`));
    }
    doc.end();
  });
}

export async function generateReportExport(query: ReportExportQueryDto, actorRole: ActorRole = "ADMIN"): Promise<ReportExport> {
  const data = await generateReports(query, actorRole);
  const date = new Date().toISOString().slice(0, 10);
  const report = query.report ?? "all";
  if (query.format === "csv") {
    return { filename: `agrivet-analytics-${report}-${date}.csv`, contentType: "text/csv; charset=utf-8", body: buildCsv(data, report) };
  }
  if (query.format === "excel") {
    return { filename: `agrivet-analytics-${report}-${date}.xlsx`, contentType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", body: await buildExcel(data, report) };
  }
  return { filename: `agrivet-analytics-${report}-${date}.pdf`, contentType: "application/pdf", body: await buildPdf(data, report) };
}
