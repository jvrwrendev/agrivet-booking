import { useEffect, useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  LabelList,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  Building2,
  CalendarDays,
  Package,
  PhilippinePeso,
  ShoppingCart,
  UserCog,
  Users as UsersIcon,
} from "lucide-react";

import { useAuth } from "@/hooks/useAuth";
import dashboardFields from "@/assets/dashboard-fields.jpg";
import { StatisticsCard } from "@/components/common/StatisticsCard";
import { ChartCard } from "@/components/common/ChartCard";
import { EmptyState } from "@/components/common/EmptyState";
import { StatusBadge } from "@/components/common/StatusBadge";
import { NotificationsCard } from "@/features/notifications/components/NotificationsCard";
import { DashboardLocationCard } from "../components/DashboardLocationCard";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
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

import { formatCurrency, formatDate, formatNumber, initials } from "@/lib/utils";
import { getStatusVariant, humanize } from "@/lib/status";
import { axisProps, gridProps, tooltipProps } from "@/lib/chart-theme";
import { getInventorySummary, listInventoryBranches } from "@/features/inventory/services/inventory.service";
import { listBookingAgents, listBookings } from "@/features/bookings/services/bookings.service";
import { getReports } from "@/features/reports/services/reports.service";
import type { InventorySummary } from "@/types/inventory";
import type { Booking } from "@/types/booking";
import type { ReportsBundleDto } from "@/types/api";

const RANGE_OPTIONS = [
  { value: "3", label: "Last 3 Months" },
  { value: "6", label: "Last 6 Months" },
  { value: "9", label: "Last 9 Months" },
  { value: "12", label: "Last 12 Months" },
] as const;

function getRangeDateFrom(months: number): string {
  const date = new Date();
  date.setHours(0, 0, 0, 0);
  date.setMonth(date.getMonth() - (months - 1));
  date.setDate(1);
  return date.toISOString().slice(0, 10);
}

export function DashboardPage() {
  const { user } = useAuth();
  const [inventorySummary, setInventorySummary] = useState<InventorySummary | null>(null);
  const [summaryLoading, setSummaryLoading] = useState(true);
  const [report, setReport] = useState<ReportsBundleDto | null>(null);
  const [reportLoading, setReportLoading] = useState(true);
  const [rangeMonths, setRangeMonths] = useState("6");
  const [pendingBookings, setPendingBookings] = useState(0);
  const [todaysBookings, setTodaysBookings] = useState(0);
  const [recentBookings, setRecentBookings] = useState<Booking[]>([]);
  const [bookingsLoading, setBookingsLoading] = useState(true);
  const [agentCount, setAgentCount] = useState(0);
  const [branchCount, setBranchCount] = useState(0);
  const [lookupsLoading, setLookupsLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    getInventorySummary()
      .then((summary) => {
        if (!cancelled) setInventorySummary(summary);
      })
      .catch(() => {
        // Dashboard still renders other metrics.
      })
      .finally(() => {
        if (!cancelled) setSummaryLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    setReportLoading(true);
    const months = Number(rangeMonths);
    getReports({ dateFrom: getRangeDateFrom(months) })
      .then((data) => {
        if (!cancelled) setReport(data);
      })
      .catch(() => {
        if (!cancelled) setReport(null);
      })
      .finally(() => {
        if (!cancelled) setReportLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [rangeMonths]);

  useEffect(() => {
    let cancelled = false;
    const todayIso = new Date().toISOString().slice(0, 10);
    setBookingsLoading(true);
    Promise.all([
      listBookings({ pageSize: 100, status: "pending" }),
      listBookings({ pageSize: 100, sortBy: "createdAt", sortOrder: "desc" }),
    ])
      .then(([pending, all]) => {
        if (cancelled) return;
        setPendingBookings(pending.total);
        setTodaysBookings(all.bookings.filter((b) => b.bookingDate === todayIso).length);
        setRecentBookings(all.bookings.slice(0, 5));
      })
      .catch(() => {
        // Leave defaults.
      })
      .finally(() => {
        if (!cancelled) setBookingsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    setLookupsLoading(true);
    Promise.all([listBookingAgents(), listInventoryBranches()])
      .then(([agents, branches]) => {
        if (cancelled) return;
        setAgentCount(agents.length);
        setBranchCount(branches.length);
      })
      .catch(() => {
        // Leave defaults.
      })
      .finally(() => {
        if (!cancelled) setLookupsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const lowStockItems = useMemo(() => inventorySummary?.alerts ?? [], [inventorySummary]);

  const recentCustomers = useMemo(() => {
    const seen = new Set<string>();
    const customers: { id: string; fullName: string; reference: string; branchName: string }[] = [];
    for (const booking of recentBookings) {
      const key = booking.customerId || booking.customerName.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      customers.push({
        id: key,
        fullName: booking.customerName,
        reference: booking.reference,
        branchName: booking.branchName,
      });
      if (customers.length >= 5) break;
    }
    return customers;
  }, [recentBookings]);

  const branchPerformance = useMemo(
    () => [...(report?.branchPerformance ?? [])].sort((a, b) => b.bookings - a.bookings),
    [report],
  );

  const maxBranchBookings = Math.max(...(report?.branchPerformance.map((b) => b.bookings) ?? [0]), 1);
  const maxAgentRevenue = Math.max(...(report?.agentPerformance.map((a) => a.revenue) ?? [0]), 1);

  const firstName = user?.fullName.split(" ")[0] ?? "there";
  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  const formattedDate = new Date().toLocaleDateString("en-PH", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  const bookingVolume = report?.bookingVolumeMonthly ?? [];

  return (
    <div className="space-y-6">
      <section className="relative overflow-hidden rounded-xl border border-primary-dark/20 bg-primary-dark">
        <img
          src={dashboardFields}
          alt=""
          aria-hidden
          className="absolute inset-0 h-full w-full object-cover object-center"
        />
        <div className="absolute inset-0 bg-primary-dark/80" aria-hidden />
        <div className="relative flex min-h-[132px] flex-col justify-center gap-4 p-5 sm:p-6 md:flex-row md:items-center md:justify-between">
          <div className="max-w-2xl">
            <h1 className="text-2xl font-semibold tracking-tight text-white md:text-[28px]">
              {greeting}, {firstName}
            </h1>
            <p className="mt-1 text-sm leading-6 text-white/80">
              Here is what is happening across your bookings, inventory, and business operations today.
            </p>
          </div>
          <div className="inline-flex w-fit items-center gap-2 rounded-lg border border-white/15 bg-white/10 px-3 py-2 text-xs font-medium text-white sm:text-sm">
            <CalendarDays className="h-4 w-4 shrink-0" aria-hidden />
            <span>{formattedDate}</span>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatisticsCard
          label="Total Products"
          to="/products"
          value={summaryLoading ? <Skeleton className="h-7 w-16" /> : formatNumber(inventorySummary?.totalProducts ?? 0)}
          icon={<Package className="h-4 w-4" aria-hidden />}
        />
        <StatisticsCard
          label="Inventory Value"
          to="/inventory"
          value={summaryLoading ? <Skeleton className="h-7 w-24" /> : formatCurrency(inventorySummary?.inventoryValue ?? 0)}
          icon={<PhilippinePeso className="h-4 w-4" aria-hidden />}
        />
        <StatisticsCard
          label="Low Stock Items"
          to="/inventory"
          value={summaryLoading ? <Skeleton className="h-7 w-10" /> : formatNumber(lowStockItems.length)}
          icon={<AlertTriangle className="h-4 w-4" aria-hidden />}
          hint="Items below minimum stock level"
        />
        <StatisticsCard
          label="Pending Bookings"
          to="/bookings"
          value={bookingsLoading ? <Skeleton className="h-7 w-10" /> : formatNumber(pendingBookings)}
          icon={<ShoppingCart className="h-4 w-4" aria-hidden />}
        />
        <StatisticsCard
          label="Today's Bookings"
          to="/bookings"
          value={bookingsLoading ? <Skeleton className="h-7 w-10" /> : formatNumber(todaysBookings)}
          icon={<ShoppingCart className="h-4 w-4" aria-hidden />}
        />
        <StatisticsCard
          label="Customers"
          to="/customers"
          value={reportLoading ? <Skeleton className="h-7 w-10" /> : formatNumber(report?.summary.uniqueCustomers ?? 0)}
          icon={<UsersIcon className="h-4 w-4" aria-hidden />}
          hint="Unique customers in the selected period"
        />
        <StatisticsCard
          label="Active Agents"
          to="/agents"
          value={lookupsLoading ? <Skeleton className="h-7 w-10" /> : formatNumber(agentCount)}
          icon={<UserCog className="h-4 w-4" aria-hidden />}
        />
        <StatisticsCard
          label="Active Branches"
          to="/branches"
          value={lookupsLoading ? <Skeleton className="h-7 w-10" /> : formatNumber(branchCount)}
          icon={<Building2 className="h-4 w-4" aria-hidden />}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-[55fr_45fr]">
        <ChartCard
          title="Bookings Overview"
          description="Monthly booking count."
          height="h-[320px]"
          actions={
            <Select value={rangeMonths} onValueChange={setRangeMonths}>
              <SelectTrigger className="h-9 w-[150px] text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {RANGE_OPTIONS.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value}>
                    {opt.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          }
        >
          {reportLoading ? (
            <Skeleton className="h-full w-full" />
          ) : bookingVolume.length === 0 ? (
            <EmptyState
              title="No booking data"
              description="Booking activity will appear here for the selected period."
            />
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={bookingVolume} margin={{ left: -12, right: 8, top: 20, bottom: 0 }}>
                <CartesianGrid {...gridProps} vertical={false} />
                <XAxis dataKey="month" {...axisProps} />
                <YAxis {...axisProps} allowDecimals={false} />
                <Tooltip {...tooltipProps} />
                <Bar dataKey="count" name="Bookings" fill="hsl(var(--chart-1))" radius={[6, 6, 0, 0]} maxBarSize={44}>
                  <LabelList dataKey="count" position="top" className="fill-muted-foreground text-[11px]" />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          )}
        </ChartCard>

        <div className="flex flex-col gap-4">
          <DashboardLocationCard />
          <NotificationsCard />
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <ChartCard
          title="Branch Performance"
          description="Bookings and completed revenue by branch location."
          height="auto"
        >
          {reportLoading ? (
            <Skeleton className="h-48 w-full" />
          ) : branchPerformance.length === 0 ? (
            <EmptyState
              title="No branch data"
              description="Branch performance will appear here once bookings are recorded."
            />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead scope="col">Branch</TableHead>
                  <TableHead scope="col" className="text-right">Bookings</TableHead>
                  <TableHead scope="col" className="text-right">Completed Revenue</TableHead>
                  <TableHead scope="col" className="w-[140px]">Activity</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {branchPerformance.map((bp) => (
                  <TableRow key={bp.branch}>
                    <TableCell className="font-medium">{bp.branch}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatNumber(bp.bookings)}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatCurrency(bp.revenue)}</TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
                          <div className="h-full rounded-full bg-primary" style={{ width: `${(bp.bookings / maxBranchBookings) * 100}%` }} />
                        </div>
                        <span className="w-9 text-right text-xs tabular-nums text-muted-foreground">
                          {Math.round((bp.bookings / maxBranchBookings) * 100)}%
                        </span>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </ChartCard>

        <ChartCard
          title="Agent Leaderboard"
          description="Top performing sales agents by completed revenue."
          height="auto"
        >
          {reportLoading ? (
            <Skeleton className="h-48 w-full" />
          ) : (report?.agentPerformance.length ?? 0) === 0 ? (
            <EmptyState
              title="No agent data"
              description="Agent performance will appear here once bookings are recorded."
            />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead scope="col">Agent</TableHead>
                  <TableHead scope="col" className="text-right">Bookings</TableHead>
                  <TableHead scope="col" className="text-right">Completed Revenue</TableHead>
                  <TableHead scope="col" className="w-[140px]">Performance</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(report?.agentPerformance ?? []).map((ap, idx) => (
                  <TableRow key={ap.agent}>
                    <TableCell>
                      <div className="flex items-center gap-2.5">
                        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary-light text-[10px] font-semibold text-primary-dark">{idx + 1}</span>
                        <span className="font-medium">{ap.agent}</span>
                      </div>
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{formatNumber(ap.bookings)}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatCurrency(ap.revenue)}</TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
                          <div className="h-full rounded-full bg-primary" style={{ width: `${(ap.revenue / maxAgentRevenue) * 100}%` }} />
                        </div>
                        <span className="w-9 text-right text-xs tabular-nums text-muted-foreground">
                          {Math.round((ap.revenue / maxAgentRevenue) * 100)}%
                        </span>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </ChartCard>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <ChartCard
          title="Recent Bookings"
          description="Latest booking transactions across all branches."
          actions={<Button asChild variant="ghost" size="sm" className="h-10"><Link to="/bookings">View all</Link></Button>}
          height="auto"
        >
          {bookingsLoading ? (
            <Skeleton className="h-48 w-full" />
          ) : recentBookings.length === 0 ? (
            <EmptyState title="No bookings yet" description="New bookings will appear here as soon as they are created." />
          ) : (
            <ul className="divide-y">
              {recentBookings.map((booking) => (
                <li key={booking.id} className="flex items-center gap-3 py-3">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-muted">
                    <ShoppingCart className="h-4 w-4 text-muted-foreground" aria-hidden />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <Link to={`/bookings/${booking.id}`} className="truncate text-sm font-medium text-foreground hover:text-primary-dark">
                        {booking.reference}
                      </Link>
                      <StatusBadge variant={getStatusVariant(booking.status)} label={humanize(booking.status)} />
                    </div>
                    <div className="truncate text-xs text-muted-foreground">{booking.customerName} · {booking.branchName}</div>
                  </div>
                  <div className="shrink-0 text-right text-xs">
                    <div className="font-medium tabular-nums text-foreground">{formatCurrency(booking.totalAmount)}</div>
                    <div className="text-muted-foreground">{formatDate(booking.bookingDate)}</div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </ChartCard>

        <ChartCard
          title="Low Stock Alert"
          description="Products that need restocking attention."
          actions={<Button asChild variant="ghost" size="sm" className="h-10"><Link to="/inventory">Manage stock</Link></Button>}
          height="auto"
        >
          {lowStockItems.length === 0 ? (
            <EmptyState title="Stock levels are healthy" description="No products are currently below their minimum stock level." />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead scope="col">Product</TableHead>
                  <TableHead scope="col" className="text-right">Stock</TableHead>
                  <TableHead scope="col" className="text-right">Minimum</TableHead>
                  <TableHead scope="col" className="text-right">Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {lowStockItems.slice(0, 5).map((product) => (
                  <TableRow key={product.productId}>
                    <TableCell>
                      <div className="min-w-0">
                        <div className="truncate text-sm font-medium text-foreground">{product.productName}</div>
                        <div className="text-xs text-muted-foreground">{product.sku}</div>
                      </div>
                    </TableCell>
                    <TableCell className="text-right font-medium tabular-nums">{product.currentStock}</TableCell>
                    <TableCell className="text-right tabular-nums text-muted-foreground">{product.minimumStock}</TableCell>
                    <TableCell className="text-right">
                      <StatusBadge variant={getStatusVariant(product.status)} label={humanize(product.status)} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </ChartCard>
      </div>

      <ChartCard
        title="Recent Customers"
        description="Customers with the latest bookings."
        actions={<Button asChild variant="ghost" size="sm" className="h-10"><Link to="/customers">View all</Link></Button>}
        height="auto"
      >
        {bookingsLoading ? (
          <Skeleton className="h-24 w-full" />
        ) : recentCustomers.length === 0 ? (
          <EmptyState title="No customers yet" description="Customers with recent bookings will appear here." />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {recentCustomers.map((customer) => (
              <div key={customer.id} className="flex items-center gap-3 rounded-lg border p-3">
                <Avatar className="h-9 w-9">
                  <AvatarFallback className="bg-primary-light text-xs font-semibold text-primary-dark">
                    {initials(customer.fullName)}
                  </AvatarFallback>
                </Avatar>
                <div className="min-w-0">
                  <div className="truncate text-sm font-medium text-foreground">{customer.fullName}</div>
                  <div className="truncate text-xs text-muted-foreground">
                    {customer.branchName.replace(" Branch", "")} · {customer.reference}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </ChartCard>
    </div>
  );
}