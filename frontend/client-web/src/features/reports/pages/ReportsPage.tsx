import { useCallback, useEffect, useRef, useState } from "react";
import {
  BarChart3,
  Building2,
  Download,
  FileSpreadsheet,
  FileText,
  Loader2,
  Package,
  PhilippinePeso,
  Printer,
  RefreshCw,
  ShoppingCart,
  TrendingUp,
  Users,
  Wallet,
} from "lucide-react";
import {
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { toast } from "sonner";
import { useRealtimeRefresh } from "@/features/realtime/RealtimeProvider";

import { PageHeader } from "@/components/common/PageHeader";
import { ChartCard } from "@/components/common/ChartCard";
import { StatisticsCard } from "@/components/common/StatisticsCard";
import { EmptyState } from "@/components/common/EmptyState";
import { ErrorState } from "@/components/common/ErrorState";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ApiError } from "@/lib/api-client";
import { axisProps, CHART_COLORS, gridProps, legendProps, tooltipProps } from "@/lib/chart-theme";
import { formatCurrency, formatNumber } from "@/lib/utils";
import { listInventoryBranches } from "@/features/inventory/services/inventory.service";
import { listBookingAgents, type BookingAgentOption } from "@/features/bookings/services/bookings.service";
import { listProducts } from "@/features/products/services/products.service";
import { listCategories } from "@/features/categories/services/categories.service";
import type { InventoryBranch } from "@/types/inventory";
import type { ReportExportFormat, ReportSection, ReportsBundleDto, ComparisonMetricDto } from "@/types/api";
import {
  downloadReport,
  getReports,
  type ReportFilters,
  type ReportPeriod,
} from "../services/reports.service";

type TabKey = "overview" | "sales" | "financial" | "agents" | "branches" | "inventory";

const PERIODS: { value: ReportPeriod; label: string }[] = [
  { value: "daily", label: "Daily" },
  { value: "weekly", label: "Weekly" },
  { value: "monthly", label: "Monthly" },
  { value: "yearly", label: "Yearly" },
];

function errMsg(error: unknown) {
  return error instanceof ApiError ? error.message : "Could not load analytics. Please try again.";
}

function pctLabel(v: number | null | undefined) {
  if (v === null || v === undefined) return "No prior data";
  const sign = v > 0 ? "+" : "";
  return `${sign}${v.toFixed(1)}% vs previous period`;
}

function metricTrend(m?: ComparisonMetricDto | null) {
  if (!m || m.changePercent === null) return undefined;
  return {
    value: Number(Math.abs(m.changePercent).toFixed(1)),
    direction: m.changePercent >= 0 ? ("up" as const) : ("down" as const),
    label: "vs previous period",
  };
}

function money(v: number | null | undefined) {
  if (v === null || v === undefined) return "N/A";
  return formatCurrency(v);
}

function MetricCard({
  label,
  metric,
  icon,
  moneyFormat,
  unavailable,
  unavailableNote,
}: {
  label: string;
  metric?: ComparisonMetricDto | null;
  icon: React.ReactNode;
  moneyFormat?: boolean;
  unavailable?: boolean;
  unavailableNote?: string;
}) {
  if (unavailable) {
    return (
      <StatisticsCard
        label={label}
        value="Unavailable"
        icon={icon}
        hint={unavailableNote ?? "Not available"}
      />
    );
  }
  const value = metric ? (moneyFormat ? formatCurrency(metric.value) : formatNumber(metric.value)) : "—";
  return (
    <StatisticsCard
      label={label}
      value={value}
      icon={icon}
      trend={metricTrend(metric)}
      hint={metric ? pctLabel(metric.changePercent) : undefined}
    />
  );
}

function Filters({
  filters, branches, agents, products, categories, onChange, onReset, onRefresh, loading,
}: {
  filters: ReportFilters;
  branches: InventoryBranch[];
  agents: BookingAgentOption[];
  products: { id: string; name: string }[];
  categories: { id: string; name: string }[];
  onChange: (k: keyof ReportFilters, v: string) => void;
  onReset: () => void;
  onRefresh: () => void;
  loading: boolean;
}) {
  return (
    <div className="grid gap-3 rounded-lg border bg-card p-4 sm:grid-cols-2 xl:grid-cols-8">
      <div className="space-y-1">
        <Label htmlFor="rf-from" className="text-xs">From</Label>
        <Input id="rf-from" type="date" value={filters.dateFrom ?? ""} onChange={(e) => onChange("dateFrom", e.target.value)} />
      </div>
      <div className="space-y-1">
        <Label htmlFor="rf-to" className="text-xs">To</Label>
        <Input id="rf-to" type="date" value={filters.dateTo ?? ""} onChange={(e) => onChange("dateTo", e.target.value)} />
      </div>
      <div className="space-y-1">
        <Label className="text-xs">Order Type</Label>
        <Select value={filters.orderType ?? "all"} onValueChange={(v) => onChange("orderType", v)}>
          <SelectTrigger aria-label="Filter by order type"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Orders</SelectItem>
            <SelectItem value="agent">Agent Orders</SelectItem>
            <SelectItem value="branch">Branch Orders</SelectItem>
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-1">
        <Label className="text-xs">Branch</Label>
        <Select value={filters.branchId ?? "all"} onValueChange={(v) => onChange("branchId", v)}>
          <SelectTrigger aria-label="Filter by branch"><SelectValue placeholder="All branches" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All branches</SelectItem>
            {branches.map((b) => <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-1">
        <Label className="text-xs">Agent</Label>
        <Select value={filters.agentId ?? "all"} onValueChange={(v) => onChange("agentId", v)}>
          <SelectTrigger aria-label="Filter by agent"><SelectValue placeholder="All agents" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All agents</SelectItem>
            {agents.filter((a) => a.agentId).map((a) => <SelectItem key={a.id} value={a.agentId ?? a.id}>{a.name}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-1">
        <Label className="text-xs">Product</Label>
        <Select value={filters.productId ?? "all"} onValueChange={(v) => onChange("productId", v)}>
          <SelectTrigger aria-label="Filter by product"><SelectValue placeholder="All products" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All products</SelectItem>
            {products.map((p) => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-1">
        <Label className="text-xs">Category</Label>
        <Select value={filters.categoryId ?? "all"} onValueChange={(v) => onChange("categoryId", v)}>
          <SelectTrigger aria-label="Filter by category"><SelectValue placeholder="All categories" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All categories</SelectItem>
            {categories.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>
      <div className="flex items-end gap-2">
        <Button type="button" variant="outline" size="sm" className="flex-1" onClick={onReset}>Reset</Button>
        <Button type="button" variant="outline" size="sm" className="flex-1" onClick={onRefresh} disabled={loading}>
          <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} aria-hidden />Refresh
        </Button>
      </div>
    </div>
  );
}

export function ReportsPage() {
  const [tab, setTab] = useState<TabKey>("overview");
  const [filters, setFilters] = useState<ReportFilters>({ period: "monthly" });
  const [report, setReport] = useState<ReportsBundleDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [exporting, setExporting] = useState<ReportExportFormat | null>(null);
  const [branches, setBranches] = useState<InventoryBranch[]>([]);
  const [agents, setAgents] = useState<BookingAgentOption[]>([]);
  const [products, setProducts] = useState<{ id: string; name: string }[]>([]);
  const [categories, setCategories] = useState<{ id: string; name: string }[]>([]);
  const reqId = useRef(0);

  useEffect(() => {
    let cancelled = false;
    listInventoryBranches().then((r) => !cancelled && setBranches(r)).catch(() => {});
    listBookingAgents().then((r) => !cancelled && setAgents(r)).catch(() => {});
    listProducts({ pageSize: 100 }).then((r) => !cancelled && setProducts(r.products.map((p) => ({ id: p.id, name: p.name })))).catch(() => {});
    listCategories({ pageSize: 100 }).then((r) => !cancelled && setCategories(r.categories.map((c) => ({ id: c.id, name: c.name })))).catch(() => {});
    return () => { cancelled = true; };
  }, []);

  const load = useCallback(async () => {
    const id = ++reqId.current;
    setLoading(true);
    try {
      const data = await getReports(filters);
      if (id !== reqId.current) return;
      setReport(data);
      setError(null);
    } catch (e) {
      if (id !== reqId.current) return;
      setError(errMsg(e));
    } finally {
      if (id === reqId.current) setLoading(false);
    }
  }, [filters]);

  useEffect(() => { void load(); }, [load]);

  useRealtimeRefresh(
    ["bookings", "branch-orders", "inventory", "products", "categories"],
    () => { void load(); },
  );

  const onFilter = (k: keyof ReportFilters, v: string) => {
    setFilters((prev) => ({ ...prev, [k]: !v || v === "all" ? undefined : v }));
  };
  const onPeriod = (p: ReportPeriod) => setFilters((prev) => ({ ...prev, period: p }));

  const onExport = async (format: ReportExportFormat) => {
    setExporting(format);
    try {
      const section: ReportSection = tab === "sales" ? "sales" : tab;
      await downloadReport(filters, format, section);
      toast.success(`${format.toUpperCase()} report downloaded`);
    } catch (e) {
      toast.error("Export failed", { description: errMsg(e) });
    } finally {
      setExporting(null);
    }
  };

  const canFinancials = report?.permissions?.canViewFinancials ?? false;
  const overview = report?.overview;
  const financial = report?.financial;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Analytics & Reports"
        description="Comprehensive sales, financial, and performance analytics for your agrivet business."
        breadcrumbs={[{ label: "Analytics" }, { label: "Analytics & Reports" }]}
        actions={
          <>
            <Badge variant="muted" className="shrink-0 text-xs">Live data</Badge>
            <Button variant="outline" size="sm" onClick={() => onExport("csv")} disabled={loading || exporting !== null}>
              {exporting === "csv" ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <FileText className="h-4 w-4" aria-hidden />}CSV
            </Button>
            <Button variant="outline" size="sm" onClick={() => onExport("excel")} disabled={loading || exporting !== null}>
              {exporting === "excel" ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <FileSpreadsheet className="h-4 w-4" aria-hidden />}Excel
            </Button>
            <Button variant="outline" size="sm" onClick={() => onExport("pdf")} disabled={loading || exporting !== null}>
              {exporting === "pdf" ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Download className="h-4 w-4" aria-hidden />}PDF
            </Button>
            <Button variant="outline" size="sm" onClick={() => window.print()} disabled={loading}>
              <Printer className="h-4 w-4" aria-hidden />Print
            </Button>
          </>
        }
      />

      <Filters filters={filters} branches={branches} agents={agents} products={products} categories={categories} onChange={onFilter} onReset={() => setFilters({ period: "monthly" })} onRefresh={() => void load()} loading={loading} />

      {report && (
        <p className="text-xs text-muted-foreground">Generated {new Date(report.generatedAt).toLocaleString("en-PH", { timeZone: "Asia/Manila" })}. Exports include current filters and selected tab.</p>
      )}

      {loading && !report ? (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-4 xl:grid-cols-5">{Array.from({ length: 10 }).map((_, i) => <Skeleton key={i} className="h-24 w-full" />)}</div>
          <Skeleton className="h-[340px] w-full" />
        </div>
      ) : error && !report ? (
        <ErrorState title="Could not load analytics" message={error} onRetry={() => void load()} />
      ) : report ? (
        <>
          {error && <div role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">{error}</div>}
          <Tabs value={tab} onValueChange={(v) => setTab(v as TabKey)}>
            <TabsList className="flex-wrap h-auto">
              <TabsTrigger value="overview">Overview</TabsTrigger>
              <TabsTrigger value="sales">Sales Analytics</TabsTrigger>
              <TabsTrigger value="financial">Financial Reports</TabsTrigger>
              <TabsTrigger value="agents">Agent Performance</TabsTrigger>
              <TabsTrigger value="branches">Branch Performance</TabsTrigger>
              <TabsTrigger value="inventory">Inventory Reports</TabsTrigger>
            </TabsList>

            <TabsContent value="overview" className="space-y-4">
              <div className="grid grid-cols-2 gap-4 xl:grid-cols-5">
                <MetricCard label="Total Orders" metric={overview?.totalOrders} icon={<ShoppingCart className="h-4 w-4" aria-hidden />} />
                <MetricCard label="Agent Orders" metric={overview?.agentOrders} icon={<Users className="h-4 w-4" aria-hidden />} />
                <MetricCard label="Branch Orders" metric={overview?.branchOrders} icon={<Building2 className="h-4 w-4" aria-hidden />} />
                <MetricCard label="Products Sold" metric={overview?.totalProductsSold} icon={<Package className="h-4 w-4" aria-hidden />} />
                <MetricCard label="Gross Sales" metric={overview?.grossSales} icon={<PhilippinePeso className="h-4 w-4" aria-hidden />} moneyFormat />
                <MetricCard label="Cost of Goods Sold" metric={overview?.costOfGoodsSold} icon={<Wallet className="h-4 w-4" aria-hidden />} moneyFormat unavailable={!canFinancials} unavailableNote="Restricted to System Admin" />
                <MetricCard label="Gross Profit" metric={overview?.grossProfit} icon={<TrendingUp className="h-4 w-4" aria-hidden />} moneyFormat unavailable={!canFinancials} unavailableNote="Restricted to System Admin" />
                <MetricCard label="Profit Margin" metric={overview?.profitMargin} icon={<TrendingUp className="h-4 w-4" aria-hidden />} unavailable={!canFinancials} unavailableNote="Restricted to System Admin" />
              </div>

              <div className="grid gap-4 lg:grid-cols-3">
                <ChartCard title="Order Distribution" description="Completed agent vs branch orders in selected period." height="h-[280px]">
                  {(report.orderComparison?.agentOrders ?? 0) + (report.orderComparison?.branchOrders ?? 0) === 0 ? (
                    <EmptyState title="No order data" description="Order comparison appears when completed orders exist." />
                  ) : (
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie data={[{ name: "Agent Orders", value: report.orderComparison?.agentOrders ?? 0 }, { name: "Branch Orders", value: report.orderComparison?.branchOrders ?? 0 }]} innerRadius={60} outerRadius={95} paddingAngle={2} dataKey="value" nameKey="name">
                          <Cell fill={CHART_COLORS[0]} />
                          <Cell fill={CHART_COLORS[1]} />
                        </Pie>
                        <Tooltip {...tooltipProps} />
                        <Legend verticalAlign="bottom" height={36} iconType="circle" wrapperStyle={{ fontSize: 11 }} />
                      </PieChart>
                    </ResponsiveContainer>
                  )}
                </ChartCard>
                <Card className="lg:col-span-2">
                  <CardHeader><CardTitle className="text-base">Order Type Summary</CardTitle></CardHeader>
                  <CardContent>
                    <Table>
                      <TableHeader><TableRow>
                        <TableHead scope="col">Order Type</TableHead>
                        <TableHead scope="col" className="text-right">Orders</TableHead>
                        <TableHead scope="col" className="text-right">Revenue</TableHead>
                        <TableHead scope="col" className="text-right">COGS</TableHead>
                        <TableHead scope="col" className="text-right">Gross Profit</TableHead>
                      </TableRow></TableHeader>
                      <TableBody>
                        {(report.orderTypeSummaries ?? []).map((s) => (
                          <TableRow key={s.orderType}>
                            <TableCell className="font-medium text-foreground">{s.orderType === "agent" ? "Agent Orders" : "Branch Orders"}</TableCell>
                            <TableCell className="text-right tabular-nums">{formatNumber(s.orders)}</TableCell>
                            <TableCell className="text-right tabular-nums">{money(s.revenue)}</TableCell>
                            <TableCell className="text-right tabular-nums">{money(s.costOfGoodsSold)}</TableCell>
                            <TableCell className="text-right tabular-nums">{money(s.grossProfit)}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                    {!canFinancials && <p className="mt-2 text-xs text-muted-foreground">Cost and profit details are visible to System Admin only.</p>}
                  </CardContent>
                </Card>
              </div>
            </TabsContent>

            <TabsContent value="sales" className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-base font-semibold text-foreground">Sales Analytics</h3>
                  <p className="text-sm text-muted-foreground">Revenue trends for all, agent, and branch orders.</p>
                </div>
                <div className="flex items-center gap-2">
                  <Label className="text-xs text-muted-foreground">Period</Label>
                  <Select value={filters.period ?? "monthly"} onValueChange={(v) => onPeriod(v as ReportPeriod)}>
                    <SelectTrigger className="w-[140px]" aria-label="Select period"><SelectValue /></SelectTrigger>
                    <SelectContent>{PERIODS.map((p) => <SelectItem key={p.value} value={p.value}>{p.label}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                <StatisticsCard label="All Orders Sales" value={money(report.salesAnalytics?.totals.allOrders)} icon={<PhilippinePeso className="h-4 w-4" aria-hidden />} />
                <StatisticsCard label="Agent Orders Sales" value={money(report.salesAnalytics?.totals.agentOrders)} icon={<Users className="h-4 w-4" aria-hidden />} />
                <StatisticsCard label="Branch Orders Sales" value={money(report.salesAnalytics?.totals.branchOrders)} icon={<Building2 className="h-4 w-4" aria-hidden />} />
                <StatisticsCard label="Selected Period" value={PERIODS.find((p) => p.value === (filters.period ?? "monthly"))?.label ?? "Monthly"} icon={<BarChart3 className="h-4 w-4" aria-hidden />} hint="Custom date range from filters" />
              </div>

              <ChartCard title="Sales Trend" description="Net sales (gross minus discounts) over the selected period." height="h-[360px]">
                {(report.salesAnalytics?.points.length ?? 0) === 0 ? (
                  <EmptyState title="No sales data" description="Sales analytics appear when completed orders exist in the selected range." />
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={report.salesAnalytics?.points ?? []}>
                      <CartesianGrid {...gridProps} />
                      <XAxis dataKey="label" {...axisProps} />
                      <YAxis {...axisProps} tickFormatter={(v) => `₱${formatNumber(Number(v))}`} />
                      <Tooltip {...tooltipProps} formatter={(value: number, name: string) => [formatCurrency(Number(value)), name]} />
                      <Legend {...legendProps} />
                      <Line type="monotone" dataKey="allOrders" name="All Orders" stroke={CHART_COLORS[0]} strokeWidth={2} dot={false} />
                      <Line type="monotone" dataKey="agentOrders" name="Agent Orders" stroke={CHART_COLORS[1]} strokeWidth={2} dot={false} />
                      <Line type="monotone" dataKey="branchOrders" name="Branch Orders" stroke={CHART_COLORS[2]} strokeWidth={2} dot={false} />
                    </LineChart>
                  </ResponsiveContainer>
                )}
              </ChartCard>
            </TabsContent>

            <TabsContent value="financial" className="space-y-4">
              <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
                <StatisticsCard label="Gross Sales" value={money(financial?.grossSales)} icon={<PhilippinePeso className="h-4 w-4" aria-hidden />} />
                <StatisticsCard label="Net Sales" value={money(financial?.netSales)} icon={<PhilippinePeso className="h-4 w-4" aria-hidden />} hint="Gross Sales − Discounts − Returns" />
                <StatisticsCard label="Cost of Goods Sold" value={canFinancials ? money(financial?.costOfGoodsSold) : "Restricted"} icon={<Wallet className="h-4 w-4" aria-hidden />} hint={canFinancials ? "Cost Price × Quantity Sold" : "System Admin only"} />
                <StatisticsCard label="Gross Profit" value={canFinancials ? money(financial?.grossProfit) : "Restricted"} icon={<TrendingUp className="h-4 w-4" aria-hidden />} hint={canFinancials ? "Net Sales − COGS" : "System Admin only"} />
              </div>

              <div className="grid gap-4 lg:grid-cols-2">
                <Card>
                  <CardHeader><CardTitle className="text-base">Financial Summary</CardTitle></CardHeader>
                  <CardContent>
                    <Table>
                      <TableBody>
                        {[
                          ["Gross Sales", money(financial?.grossSales)],
                          ["Discounts", money(financial?.discounts)],
                          ["Returns", money(financial?.returns)],
                          ["Net Sales", money(financial?.netSales)],
                          ["Cost of Goods Sold", canFinancials ? money(financial?.costOfGoodsSold) : "Restricted"],
                          ["Gross Profit", canFinancials ? money(financial?.grossProfit) : "Restricted"],
                          ["Profit Margin", canFinancials ? (financial?.netProfitMargin === null || financial?.netProfitMargin === undefined ? "N/A" : `${financial.netProfitMargin.toFixed(2)}%`) : "Restricted"],
                        ].map(([k, v]) => (
                          <TableRow key={String(k)}>
                            <TableCell className="font-medium text-foreground">{k}</TableCell>
                            <TableCell className="text-right tabular-nums">{v}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                    {!canFinancials && <p className="mt-2 text-xs text-muted-foreground">Cost, profit, and margin details are visible to System Admin only.</p>}
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader><CardTitle className="text-base">Top-Selling Products</CardTitle></CardHeader>
                  <CardContent>
                    {(report.topProducts ?? []).length === 0 ? (
                      <EmptyState title="No product sales data" description="Top products appear when completed orders exist." />
                    ) : (
                      <div className="overflow-auto">
                        <Table>
                          <TableHeader><TableRow>
                            <TableHead scope="col">Product</TableHead>
                            <TableHead scope="col" className="text-right">Qty</TableHead>
                            <TableHead scope="col" className="text-right">Sales</TableHead>
                            <TableHead scope="col" className="text-right">Profit</TableHead>
                            <TableHead scope="col" className="text-right">Margin</TableHead>
                          </TableRow></TableHeader>
                          <TableBody>
                            {(report.topProducts ?? []).slice(0, 10).map((p) => (
                              <TableRow key={p.productId ?? p.productName}>
                                <TableCell className="font-medium text-foreground">{p.productName}</TableCell>
                                <TableCell className="text-right tabular-nums">{formatNumber(p.quantitySold)}</TableCell>
                                <TableCell className="text-right tabular-nums">{money(p.totalSales)}</TableCell>
                                <TableCell className="text-right tabular-nums">{money(p.grossProfit)}</TableCell>
                                <TableCell className="text-right tabular-nums">{p.profitMargin === null ? "N/A" : `${p.profitMargin.toFixed(2)}%`}</TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      </div>
                    )}
                  </CardContent>
                </Card>
              </div>
            </TabsContent>

            <TabsContent value="agents" className="space-y-4">
              <Card>
                <CardHeader><CardTitle className="text-base">Agent Performance Rankings</CardTitle></CardHeader>
                <CardContent>
                  {(report.agentRankings ?? []).length === 0 ? (
                    <EmptyState title="No agent data" description="Agent performance appears when agent orders exist in the selected range." />
                  ) : (
                    <div className="overflow-auto">
                      <Table>
                        <TableHeader><TableRow>
                          <TableHead scope="col">Rank</TableHead>
                          <TableHead scope="col">Agent</TableHead>
                          <TableHead scope="col" className="text-right">Orders</TableHead>
                          <TableHead scope="col" className="text-right">Completed</TableHead>
                          <TableHead scope="col" className="text-right">Revenue</TableHead>
                          <TableHead scope="col" className="text-right">COGS</TableHead>
                          <TableHead scope="col" className="text-right">Gross Profit</TableHead>
                          <TableHead scope="col" className="text-right">Margin</TableHead>
                        </TableRow></TableHeader>
                        <TableBody>
                          {(report.agentRankings ?? []).map((r, i) => (
                            <TableRow key={r.id ?? r.name}>
                              <TableCell className="tabular-nums">{i + 1}</TableCell>
                              <TableCell className="font-medium text-foreground">{r.name}</TableCell>
                              <TableCell className="text-right tabular-nums">{formatNumber(r.orders)}</TableCell>
                              <TableCell className="text-right tabular-nums">{formatNumber(r.completedOrders)}</TableCell>
                              <TableCell className="text-right tabular-nums">{money(r.revenue)}</TableCell>
                              <TableCell className="text-right tabular-nums">{money(r.costOfGoodsSold)}</TableCell>
                              <TableCell className="text-right tabular-nums">{money(r.grossProfit)}</TableCell>
                              <TableCell className="text-right tabular-nums">{r.profitMargin === null ? "N/A" : `${r.profitMargin.toFixed(2)}%`}</TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="branches" className="space-y-4">
              <Card>
                <CardHeader><CardTitle className="text-base">Branch Performance Rankings</CardTitle></CardHeader>
                <CardContent>
                  {(report.branchRankings ?? []).length === 0 ? (
                    <EmptyState title="No branch data" description="Branch performance appears when branch orders exist in the selected range." />
                  ) : (
                    <div className="overflow-auto">
                      <Table>
                        <TableHeader><TableRow>
                          <TableHead scope="col">Rank</TableHead>
                          <TableHead scope="col">Branch</TableHead>
                          <TableHead scope="col" className="text-right">Orders</TableHead>
                          <TableHead scope="col" className="text-right">Completed</TableHead>
                          <TableHead scope="col" className="text-right">Revenue</TableHead>
                          <TableHead scope="col" className="text-right">COGS</TableHead>
                          <TableHead scope="col" className="text-right">Gross Profit</TableHead>
                          <TableHead scope="col" className="text-right">Margin</TableHead>
                        </TableRow></TableHeader>
                        <TableBody>
                          {(report.branchRankings ?? []).map((r, i) => (
                            <TableRow key={r.id ?? r.name}>
                              <TableCell className="tabular-nums">{i + 1}</TableCell>
                              <TableCell className="font-medium text-foreground">{r.name}</TableCell>
                              <TableCell className="text-right tabular-nums">{formatNumber(r.orders)}</TableCell>
                              <TableCell className="text-right tabular-nums">{formatNumber(r.completedOrders)}</TableCell>
                              <TableCell className="text-right tabular-nums">{money(r.revenue)}</TableCell>
                              <TableCell className="text-right tabular-nums">{money(r.costOfGoodsSold)}</TableCell>
                              <TableCell className="text-right tabular-nums">{money(r.grossProfit)}</TableCell>
                              <TableCell className="text-right tabular-nums">{r.profitMargin === null ? "N/A" : `${r.profitMargin.toFixed(2)}%`}</TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="inventory" className="space-y-4">
              <div className="grid gap-4 lg:grid-cols-3">
                <ChartCard title="Inventory Valuation by Category" description="Estimated stock value by category (cost basis)." height="h-[280px]">
                  {report.inventoryByCategory.length === 0 ? (
                    <EmptyState title="No valuation data" description="Category valuations appear once products carry stock." />
                  ) : (
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie data={report.inventoryByCategory} innerRadius={55} outerRadius={90} paddingAngle={2} dataKey="value" nameKey="category">
                          {report.inventoryByCategory.map((_, i) => <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />)}
                        </Pie>
                        <Tooltip {...tooltipProps} formatter={(value: number) => formatCurrency(Number(value))} />
                        <Legend verticalAlign="bottom" height={36} iconType="circle" wrapperStyle={{ fontSize: 11 }} />
                      </PieChart>
                    </ResponsiveContainer>
                  )}
                </ChartCard>

                <Card className="lg:col-span-2">
                  <CardHeader><CardTitle className="text-base">Low Stock Products</CardTitle></CardHeader>
                  <CardContent>
                    {report.lowStockProducts.length === 0 ? (
                      <EmptyState title="No low stock products" description="Every product is currently above its minimum level." />
                    ) : (
                      <div className="overflow-auto">
                        <Table>
                          <TableHeader><TableRow>
                            <TableHead scope="col">Product</TableHead>
                            <TableHead scope="col">SKU</TableHead>
                            <TableHead scope="col" className="text-right">Stock</TableHead>
                            <TableHead scope="col" className="text-right">Minimum</TableHead>
                          </TableRow></TableHeader>
                          <TableBody>
                            {report.lowStockProducts.map((p) => (
                              <TableRow key={`${p.sku}-${p.name}`}>
                                <TableCell className="font-medium text-foreground">{p.name}</TableCell>
                                <TableCell className="font-mono text-xs">{p.sku}</TableCell>
                                <TableCell className="text-right tabular-nums">{p.stock}</TableCell>
                                <TableCell className="text-right tabular-nums text-muted-foreground">{p.minimum}</TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      </div>
                    )}
                  </CardContent>
                </Card>
              </div>

              <Card>
                <CardHeader><CardTitle className="text-base">Top-Selling Products</CardTitle></CardHeader>
                <CardContent>
                  {(report.topProducts ?? []).length === 0 ? (
                    <EmptyState title="No product sales data" description="Top-selling products appear when completed orders exist." />
                  ) : (
                    <div className="overflow-auto">
                      <Table>
                        <TableHeader><TableRow>
                          <TableHead scope="col">Product</TableHead>
                          <TableHead scope="col" className="text-right">Qty Sold</TableHead>
                          <TableHead scope="col" className="text-right">Cost Price</TableHead>
                          <TableHead scope="col" className="text-right">Selling Price</TableHead>
                          <TableHead scope="col" className="text-right">Total Sales</TableHead>
                          <TableHead scope="col" className="text-right">Total Cost</TableHead>
                          <TableHead scope="col" className="text-right">Gross Profit</TableHead>
                          <TableHead scope="col" className="text-right">Margin</TableHead>
                        </TableRow></TableHeader>
                        <TableBody>
                          {(report.topProducts ?? []).map((p) => (
                            <TableRow key={p.productId ?? p.productName}>
                              <TableCell className="font-medium text-foreground">{p.productName}</TableCell>
                              <TableCell className="text-right tabular-nums">{formatNumber(p.quantitySold)}</TableCell>
                              <TableCell className="text-right tabular-nums">{money(p.costPrice)}</TableCell>
                              <TableCell className="text-right tabular-nums">{money(p.sellingPrice)}</TableCell>
                              <TableCell className="text-right tabular-nums">{money(p.totalSales)}</TableCell>
                              <TableCell className="text-right tabular-nums">{money(p.totalCost)}</TableCell>
                              <TableCell className="text-right tabular-nums">{money(p.grossProfit)}</TableCell>
                              <TableCell className="text-right tabular-nums">{p.profitMargin === null ? "N/A" : `${p.profitMargin.toFixed(2)}%`}</TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        </>
      ) : null}
    </div>
  );
}
