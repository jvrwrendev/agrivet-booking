import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  Building2,
  CalendarDays,
  Package,
  PhilippinePeso,
  ShoppingCart,
  UserCog,
  Users,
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

import { useAuth } from "@/hooks/useAuth";
import { usePermissions } from "@/hooks/usePermissions";
import { useRealtimeRefresh } from "@/features/realtime/RealtimeProvider";
import dashboardFields from "@/assets/dashboard-fields.jpg";
import { ChartCard } from "@/components/common/ChartCard";
import { StatisticsCard } from "@/components/common/StatisticsCard";
import { EmptyState } from "@/components/common/EmptyState";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { StatusBadge } from "@/components/common/StatusBadge";

import { formatCurrency, formatNumber } from "@/lib/utils";
import { getStatusVariant, humanize } from "@/lib/status";
import { axisProps, gridProps, legendProps, tooltipProps } from "@/lib/chart-theme";
import { getInventorySummary, listInventoryBranches } from "@/features/inventory/services/inventory.service";
import { listBookingAgents } from "@/features/bookings/services/bookings.service";
import { getReports, type ReportPeriod } from "@/features/reports/services/reports.service";
import type { InventorySummary } from "@/types/inventory";
import type { ReportsBundleDto } from "@/types/api";
import { DashboardLocationCard } from "../components/DashboardLocationCard";
import { NotificationsCard } from "@/features/notifications/components/NotificationsCard";

type RangePreset = "7d" | "30d" | "90d" | "custom";

function toDateInput(d: Date) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function presetRange(preset: RangePreset) {
  const now = new Date();
  const to = toDateInput(now);
  const from = new Date(now);
  if (preset === "7d") from.setDate(from.getDate() - 6);
  if (preset === "30d") from.setDate(from.getDate() - 29);
  if (preset === "90d") from.setDate(from.getDate() - 89);
  return { from: toDateInput(from), to };
}

function pctText(v: number | null | undefined) {
  if (v === null || v === undefined) return "No prior data";
  const sign = v > 0 ? "+" : "";
  return `${sign}${v.toFixed(1)}% vs previous period`;
}

function trend(v: number | null | undefined) {
  if (v === null || v === undefined) return undefined;
  return { value: Number(Math.abs(v).toFixed(1)), direction: v >= 0 ? ("up" as const) : ("down" as const), label: "vs previous period" };
}

export function DashboardPage() {
  const { user } = useAuth();
  const { can } = usePermissions();
  const canViewInventory = can("inventory.view");
  const [preset, setPreset] = useState<RangePreset>("30d");
  const initial = presetRange("30d");
  const [dateFrom, setDateFrom] = useState(initial.from);
  const [dateTo, setDateTo] = useState(initial.to);
  const [period, setPeriod] = useState<ReportPeriod>("daily");
  const [report, setReport] = useState<ReportsBundleDto | null>(null);
  const [reportLoading, setReportLoading] = useState(true);
  const [reportError, setReportError] = useState<string | null>(null);
  const [inventorySummary, setInventorySummary] = useState<InventorySummary | null>(null);
  const [summaryLoading, setSummaryLoading] = useState(true);
  const [agentCount, setAgentCount] = useState(0);
  const [branchCount, setBranchCount] = useState(0);
  const [lookupsLoading, setLookupsLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    if (!canViewInventory) {
      setSummaryLoading(false);
      return () => { cancelled = true; };
    }
    setSummaryLoading(true);
    getInventorySummary().then((s) => !cancelled && setInventorySummary(s)).catch(() => {}).finally(() => !cancelled && setSummaryLoading(false));
    return () => { cancelled = true; };
  }, [canViewInventory]);

  useEffect(() => {
    let cancelled = false;
    setLookupsLoading(true);
    Promise.all([listBookingAgents(), listInventoryBranches()])
      .then(([a, b]) => { if (!cancelled) { setAgentCount(a.length); setBranchCount(b.length); } })
      .catch(() => {})
      .finally(() => !cancelled && setLookupsLoading(false));
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    let cancelled = false;
    setReportLoading(true);
    setReportError(null);
    getReports({ dateFrom, dateTo, period })
      .then((data) => { if (!cancelled) setReport(data); })
      .catch((e) => { if (!cancelled) setReportError(e instanceof Error ? e.message : "Could not load dashboard data."); })
      .finally(() => !cancelled && setReportLoading(false));
    return () => { cancelled = true; };
  }, [dateFrom, dateTo, period]);

  useRealtimeRefresh(
    ["bookings", "branch-orders", "inventory", "products", "customers", "agents", "branches"],
    () => {
      if (canViewInventory) {
        getInventorySummary().then(setInventorySummary).catch(() => {});
      }
      getReports({ dateFrom, dateTo, period }).then(setReport).catch(() => {});
      Promise.all([listBookingAgents(), listInventoryBranches()])
        .then(([a, b]) => {
          setAgentCount(a.length);
          setBranchCount(b.length);
        })
        .catch(() => {});
    },
  );

  const onPreset = (p: RangePreset) => {
    setPreset(p);
    if (p !== "custom") {
      const r = presetRange(p);
      setDateFrom(r.from);
      setDateTo(r.to);
    }
  };

  const overview = report?.overview;
  const financial = report?.financial;
  const canFinancials = report?.permissions?.canViewFinancials ?? false;
  const lowStockItems = useMemo(() => inventorySummary?.alerts ?? [], [inventorySummary]);

  const firstName = user?.fullName.split(" ")[0] ?? "there";
  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  const formattedDate = new Date().toLocaleDateString("en-PH", { weekday: "long", year: "numeric", month: "long", day: "numeric" });

  const salesPoints = report?.salesAnalytics?.points ?? [];
  const donutData = [
    { name: "Agent Orders", value: report?.orderComparison?.agentOrders ?? 0 },
    { name: "Branch Orders", value: report?.orderComparison?.branchOrders ?? 0 },
  ];
  const totalDonut = donutData.reduce((s, d) => s + d.value, 0);
  const salesSummary = report?.orderTypeSummaries ?? [];
  const topProducts = (report?.topProducts ?? []).slice(0, 5);

  return (
    <div className="space-y-6">
      <section className="relative overflow-hidden rounded-xl border border-primary-dark/20 bg-primary-dark">
        <img src={dashboardFields} alt="" aria-hidden className="absolute inset-0 h-full w-full object-cover object-center" />
        <div className="absolute inset-0 bg-primary-dark/80" aria-hidden />
        <div className="relative flex min-h-[132px] flex-col gap-4 p-5 sm:p-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <h1 className="text-2xl font-semibold tracking-tight text-white md:text-[28px]">{greeting}, {firstName}</h1>
            <p className="mt-1 text-sm leading-6 text-white/80">Here's your business overview, sales performance, and key operations today.</p>
            <div className="mt-3 inline-flex w-fit items-center gap-2 rounded-lg border border-white/15 bg-white/10 px-3 py-2 text-xs font-medium text-white sm:text-sm">
              <CalendarDays className="h-4 w-4 shrink-0" aria-hidden />
              <span>{formattedDate}</span>
            </div>
          </div>
          <div className="grid gap-2 rounded-lg border border-white/15 bg-white/10 p-3 sm:grid-cols-2 lg:w-[420px]">
            <div className="space-y-1 sm:col-span-2">
              <Label className="text-xs text-white/80">Date Range</Label>
              <Select value={preset} onValueChange={(v) => onPreset(v as RangePreset)}>
                <SelectTrigger className="h-9 border-white/20 bg-white/10 text-white"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="7d">Last 7 days</SelectItem>
                  <SelectItem value="30d">Last 30 days</SelectItem>
                  <SelectItem value="90d">Last 90 days</SelectItem>
                  <SelectItem value="custom">Custom range</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label htmlFor="dash-from" className="text-xs text-white/80">From</Label>
              <Input id="dash-from" type="date" value={dateFrom} onChange={(e) => { setDateFrom(e.target.value); setPreset("custom"); }} className="h-9 border-white/20 bg-white/10 text-white" />
            </div>
            <div className="space-y-1">
              <Label htmlFor="dash-to" className="text-xs text-white/80">To</Label>
              <Input id="dash-to" type="date" value={dateTo} onChange={(e) => { setDateTo(e.target.value); setPreset("custom"); }} className="h-9 border-white/20 bg-white/10 text-white" />
            </div>
          </div>
        </div>
      </section>

      {reportError && <div role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">{reportError}</div>}

      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <StatisticsCard label="Total Orders" value={reportLoading ? <Skeleton className="h-7 w-16" /> : formatNumber(overview?.totalOrders.value ?? 0)} icon={<ShoppingCart className="h-4 w-4" aria-hidden />} trend={trend(overview?.totalOrders.changePercent)} hint={pctText(overview?.totalOrders.changePercent)} />
        <StatisticsCard label="Agent Orders" value={reportLoading ? <Skeleton className="h-7 w-16" /> : formatNumber(overview?.agentOrders.value ?? 0)} icon={<Users className="h-4 w-4" aria-hidden />} trend={trend(overview?.agentOrders.changePercent)} hint={pctText(overview?.agentOrders.changePercent)} />
        <StatisticsCard label="Branch Orders" value={reportLoading ? <Skeleton className="h-7 w-16" /> : formatNumber(overview?.branchOrders.value ?? 0)} icon={<Building2 className="h-4 w-4" aria-hidden />} trend={trend(overview?.branchOrders.changePercent)} hint={pctText(overview?.branchOrders.changePercent)} />
        <StatisticsCard label="Total Products Sold" value={reportLoading ? <Skeleton className="h-7 w-16" /> : formatNumber(overview?.totalProductsSold.value ?? 0)} icon={<Package className="h-4 w-4" aria-hidden />} trend={trend(overview?.totalProductsSold.changePercent)} hint={pctText(overview?.totalProductsSold.changePercent)} />
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
        <ChartCard
          title="Sales Analytics"
          description="Net sales trend across all, agent, and branch orders."
          height="h-[340px]"
          actions={
            <Select value={period} onValueChange={(v) => setPeriod(v as ReportPeriod)}>
              <SelectTrigger className="h-9 w-[130px]" aria-label="Select sales period"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="daily">Daily</SelectItem>
                <SelectItem value="weekly">Weekly</SelectItem>
                <SelectItem value="monthly">Monthly</SelectItem>
              </SelectContent>
            </Select>
          }
        >
          {reportLoading ? <Skeleton className="h-full w-full" /> : salesPoints.length === 0 ? (
            <EmptyState title="No sales data" description="Sales analytics will appear when completed orders exist in the selected range." />
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={salesPoints} margin={{ left: 8, right: 8, top: 8, bottom: 0 }}>
                <CartesianGrid {...gridProps} />
                <XAxis dataKey="label" {...axisProps} />
                <YAxis {...axisProps} tickFormatter={(v) => `₱${formatNumber(Number(v))}`} />
                <Tooltip {...tooltipProps} formatter={(value: number, name: string) => [formatCurrency(Number(value)), name]} />
                <Legend {...legendProps} />
                <Line type="monotone" dataKey="allOrders" name="All Orders" stroke="#166534" strokeWidth={2.5} dot={false} />
                <Line type="monotone" dataKey="agentOrders" name="Agent Orders" stroke="#22c55e" strokeWidth={2} dot={false} />
                <Line type="monotone" dataKey="branchOrders" name="Branch Orders" stroke="#86efac" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          )}
        </ChartCard>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Revenue & Income</CardTitle>
            <p className="text-xs text-muted-foreground">Financial summary for the selected period.</p>
          </CardHeader>
          <CardContent className="space-y-3">
            {reportLoading ? Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-12 w-full" />) : (
              <>
                <div className="flex items-center justify-between rounded-lg border px-3 py-2"><span className="text-sm text-muted-foreground">Gross Sales</span><span className="font-semibold tabular-nums text-foreground">{formatCurrency(financial?.grossSales ?? 0)}</span></div>
                <div className="flex items-center justify-between rounded-lg border px-3 py-2"><span className="text-sm text-muted-foreground">Total Cost of Goods Sold</span><span className="font-semibold tabular-nums text-foreground">{canFinancials ? formatCurrency(financial?.costOfGoodsSold ?? 0) : "Restricted"}</span></div>
                <div className="flex items-center justify-between rounded-lg border px-3 py-2"><span className="text-sm text-muted-foreground">Gross Profit</span><span className="font-semibold tabular-nums text-foreground">{canFinancials ? formatCurrency(financial?.grossProfit ?? 0) : "Restricted"}</span></div>
                <div className="flex items-center justify-between rounded-lg border px-3 py-2"><span className="text-sm text-muted-foreground">Profit Margin</span><span className="font-semibold tabular-nums text-foreground">{canFinancials ? `${(financial?.netProfitMargin ?? 0).toFixed(2)}%` : "Restricted"}</span></div>
                {!canFinancials && <p className="text-xs text-muted-foreground">Cost and profit details are visible to System Admin only.</p>}
              </>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Orders Overview</CardTitle>
            <p className="text-xs text-muted-foreground">Completed order distribution by type.</p>
          </CardHeader>
          <CardContent>
            {reportLoading ? <Skeleton className="h-[280px] w-full" /> : totalDonut === 0 ? (
              <EmptyState title="No order data" description="Order distribution appears when completed orders exist." />
            ) : (
              <>
                <div className="h-[240px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={donutData} innerRadius={62} outerRadius={92} paddingAngle={2} dataKey="value" nameKey="name">
                        <Cell fill="#166534" />
                        <Cell fill="#86efac" />
                      </Pie>
                      <Tooltip {...tooltipProps} formatter={(value: number, name: string) => [`${value} (${totalDonut ? ((Number(value) / totalDonut) * 100).toFixed(1) : 0}%)`, name]} />
                      <Legend verticalAlign="bottom" height={36} iconType="circle" wrapperStyle={{ fontSize: 11 }} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="mt-2 grid grid-cols-3 gap-2 text-center text-xs">
                  <div><div className="font-semibold text-foreground">{formatNumber(totalDonut)}</div><div className="text-muted-foreground">Total</div></div>
                  <div><div className="font-semibold text-foreground">{formatNumber(donutData[0].value)}</div><div className="text-muted-foreground">Agent</div></div>
                  <div><div className="font-semibold text-foreground">{formatNumber(donutData[1].value)}</div><div className="text-muted-foreground">Branch</div></div>
                </div>
              </>
            )}
          </CardContent>
        </Card>

        <Card className="xl:col-span-2">
          <CardHeader className="flex flex-row items-start justify-between gap-3 space-y-0">
            <div>
              <CardTitle className="text-base">Top-Selling Products</CardTitle>
              <p className="text-xs text-muted-foreground">Best-performing products in the selected period.</p>
            </div>
            <Button asChild variant="ghost" size="sm"><Link to="/reports">View All</Link></Button>
          </CardHeader>
          <CardContent>
            {reportLoading ? <Skeleton className="h-48 w-full" /> : topProducts.length === 0 ? (
              <EmptyState title="No product sales data" description="Top-selling products appear when completed orders exist." />
            ) : (
              <div className="overflow-auto">
                <Table>
                  <TableHeader><TableRow>
                    <TableHead scope="col">Product</TableHead>
                    <TableHead scope="col" className="text-right">Qty Sold</TableHead>
                    <TableHead scope="col" className="text-right">Gross Sales</TableHead>
                    <TableHead scope="col" className="text-right">Total Cost</TableHead>
                    <TableHead scope="col" className="text-right">Gross Profit</TableHead>
                  </TableRow></TableHeader>
                  <TableBody>
                    {topProducts.map((p) => (
                      <TableRow key={p.productId ?? p.productName}>
                        <TableCell>
                          <div className="flex items-center gap-3">
                            {p.image ? (
                              <img src={p.image} alt="" className="h-9 w-9 rounded-md border object-cover" />
                            ) : (
                              <div className="flex h-9 w-9 items-center justify-center rounded-md border bg-muted text-muted-foreground"><Package className="h-4 w-4" aria-hidden /></div>
                            )}
                            <span className="font-medium text-foreground">{p.productName}</span>
                          </div>
                        </TableCell>
                        <TableCell className="text-right tabular-nums">{formatNumber(p.quantitySold)}</TableCell>
                        <TableCell className="text-right tabular-nums">{formatCurrency(p.totalSales)}</TableCell>
                        <TableCell className="text-right tabular-nums">{canFinancials ? formatCurrency(p.totalCost ?? 0) : "Restricted"}</TableCell>
                        <TableCell className="text-right tabular-nums">{canFinancials ? formatCurrency(p.grossProfit ?? 0) : "Restricted"}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {(["agent", "branch"] as const).map((type) => {
          const s = salesSummary.find((x) => x.orderType === type);
          const totalRevenue = salesSummary.reduce((acc, x) => acc + x.revenue, 0);
          const contribution = totalRevenue > 0 ? ((s?.revenue ?? 0) / totalRevenue) * 100 : 0;
          const label = type === "agent" ? "Agent Sales" : "Branch Sales";
          return (
            <Card key={type}>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between gap-2">
                  <CardTitle className="text-base">{label}</CardTitle>
                  <span className="text-xs font-medium text-muted-foreground">{contribution.toFixed(1)}% of revenue</span>
                </div>
              </CardHeader>
              <CardContent className="space-y-2">
                <div className="flex items-center justify-between text-sm"><span className="text-muted-foreground">Orders</span><span className="font-medium tabular-nums">{formatNumber(s?.orders ?? 0)}</span></div>
                <div className="flex items-center justify-between text-sm"><span className="text-muted-foreground">Revenue</span><span className="font-medium tabular-nums">{formatCurrency(s?.revenue ?? 0)}</span></div>
                <div className="flex items-center justify-between text-sm"><span className="text-muted-foreground">Cost of Goods Sold</span><span className="font-medium tabular-nums">{canFinancials ? formatCurrency(s?.costOfGoodsSold ?? 0) : "Restricted"}</span></div>
                <div className="flex items-center justify-between text-sm"><span className="text-muted-foreground">Gross Profit</span><span className="font-medium tabular-nums">{canFinancials ? formatCurrency(s?.grossProfit ?? 0) : "Restricted"}</span></div>
                <div className="h-1.5 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary" style={{ width: `${Math.min(100, contribution)}%` }} /></div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <div className="grid gap-4 lg:grid-cols-[55fr_45fr]">
        <DashboardLocationCard />
        <NotificationsCard />
      </div>

      <div className="grid grid-cols-2 gap-4 xl:grid-cols-6">
        <StatisticsCard label="Inventory Value" to="/inventory" value={summaryLoading ? <Skeleton className="h-7 w-24" /> : formatCurrency(inventorySummary?.inventoryValue ?? 0)} icon={<PhilippinePeso className="h-4 w-4" aria-hidden />} />
        <StatisticsCard label="Total Products" to="/products" value={summaryLoading ? <Skeleton className="h-7 w-16" /> : formatNumber(inventorySummary?.totalProducts ?? 0)} icon={<Package className="h-4 w-4" aria-hidden />} />
        <StatisticsCard label="Low Stock Items" to="/inventory" value={summaryLoading ? <Skeleton className="h-7 w-10" /> : formatNumber(lowStockItems.length)} icon={<AlertTriangle className="h-4 w-4" aria-hidden />} hint="Below minimum stock level" />
        <StatisticsCard label="Active Agents" to="/agents" value={lookupsLoading ? <Skeleton className="h-7 w-10" /> : formatNumber(agentCount)} icon={<UserCog className="h-4 w-4" aria-hidden />} />
        <StatisticsCard label="Active Branches" to="/branches" value={lookupsLoading ? <Skeleton className="h-7 w-10" /> : formatNumber(branchCount)} icon={<Building2 className="h-4 w-4" aria-hidden />} />
        <StatisticsCard label="Total Customers" to="/customers" value={reportLoading ? <Skeleton className="h-7 w-10" /> : formatNumber(report?.summary.uniqueCustomers ?? 0)} icon={<Users className="h-4 w-4" aria-hidden />} hint="Unique customers in selected period" />
      </div>

      <Card>
        <CardHeader className="flex flex-row items-start justify-between gap-3 space-y-0">
          <div>
            <CardTitle className="text-base">Low Stock Alert</CardTitle>
            <p className="text-xs text-muted-foreground">Products that need restocking attention.</p>
          </div>
          <Button asChild variant="ghost" size="sm"><Link to="/inventory">Manage stock</Link></Button>
        </CardHeader>
        <CardContent>
          {summaryLoading ? <Skeleton className="h-40 w-full" /> : lowStockItems.length === 0 ? (
            <EmptyState title="Stock levels are healthy" description="No products are currently below their minimum stock level." />
          ) : (
            <div className="overflow-auto">
              <Table>
                <TableHeader><TableRow>
                  <TableHead scope="col">Product</TableHead>
                  <TableHead scope="col" className="text-right">Stock</TableHead>
                  <TableHead scope="col" className="text-right">Minimum</TableHead>
                  <TableHead scope="col" className="text-right">Status</TableHead>
                </TableRow></TableHeader>
                <TableBody>
                  {lowStockItems.slice(0, 8).map((p) => (
                    <TableRow key={p.productId}>
                      <TableCell>
                        <div className="min-w-0">
                          <div className="truncate text-sm font-medium text-foreground">{p.productName}</div>
                          <div className="text-xs text-muted-foreground">{p.sku}</div>
                        </div>
                      </TableCell>
                      <TableCell className="text-right font-medium tabular-nums">{p.currentStock}</TableCell>
                      <TableCell className="text-right tabular-nums text-muted-foreground">{p.minimumStock}</TableCell>
                      <TableCell className="text-right"><StatusBadge variant={getStatusVariant(p.status)} label={humanize(p.status)} /></TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
