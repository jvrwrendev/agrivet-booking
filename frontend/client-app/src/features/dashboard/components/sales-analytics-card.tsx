import React, { useCallback, useEffect, useRef, useState } from "react";
import { Pressable, View } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import { BarChart3, TrendingDown, TrendingUp } from "lucide-react-native";
import { colors } from "@/theme";
import { cn, formatCurrency } from "@/lib/utils";
import { Card } from "@/components/ui/card";
import { Text } from "@/components/ui/text";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { getAgentSalesAnalytics } from "@/services/analytics.service";
import type {
  AgentSalesAnalytics,
  SalesAnalyticsPeriod,
} from "@/types/analytics";
import { SalesLineChart } from "./sales-line-chart";

const PERIODS: { key: SalesAnalyticsPeriod; label: string }[] = [
  { key: "daily", label: "Daily" },
  { key: "weekly", label: "Weekly" },
  { key: "monthly", label: "Monthly" },
];

const REFRESH_INTERVAL_MS = 30_000;

interface SalesAnalyticsCardProps {
  /** Increment to request a refresh (e.g. from pull-to-refresh). */
  refreshKey?: number;
}

export function SalesAnalyticsCard({
  refreshKey = 0,
}: SalesAnalyticsCardProps) {
  const [period, setPeriod] = useState<SalesAnalyticsPeriod>("weekly");
  const [data, setData] = useState<AgentSalesAnalytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const requestId = useRef(0);
  const lastRefreshKey = useRef(refreshKey);

  const load = useCallback(
    async (target: SalesAnalyticsPeriod, options?: { silent?: boolean }) => {
      const id = requestId.current + 1;
      requestId.current = id;
      if (!options?.silent) {
        setLoading(true);
        setError(null);
      }
      try {
        const result = await getAgentSalesAnalytics(target);
        if (id !== requestId.current) return;
        setData(result);
        setError(null);
      } catch (err) {
        if (id !== requestId.current) return;
        setError(
          err instanceof Error
            ? err.message
            : "Failed to load sales analytics."
        );
      } finally {
        if (id === requestId.current) {
          setLoading(false);
        }
      }
    },
    []
  );

  // Refresh when the tab regains focus and keep the numbers current while it
  // stays open, so newly completed orders are reflected automatically.
  useFocusEffect(
    useCallback(() => {
      void load(period);
      const timer = setInterval(() => {
        void load(period, { silent: true });
      }, REFRESH_INTERVAL_MS);
      return () => clearInterval(timer);
    }, [load, period])
  );

  // Pull-to-refresh from the dashboard.
  useEffect(() => {
    if (lastRefreshKey.current === refreshKey) return;
    lastRefreshKey.current = refreshKey;
    void load(period, { silent: true });
  }, [refreshKey, load, period]);

  const handlePeriodChange = (next: SalesAnalyticsPeriod) => {
    if (next === period) return;
    setData(null);
    setError(null);
    setLoading(true);
    setPeriod(next);
  };

  const growth = data?.growthPercent ?? null;
  const showEmpty =
    !loading && data != null && data.completedOrders === 0 && !error;

  return (
    <Card>
      <View className="flex-row items-start justify-between">
        <View className="flex-1 pr-3">
          <Text variant="h3" weight="semibold">
            Sales Analytics
          </Text>
          <Text variant="small" tone="muted" className="mt-0.5">
            Completed sales from your bookings
          </Text>
        </View>
        <View className="h-9 w-9 items-center justify-center rounded-full bg-primary-light">
          <BarChart3 size={18} color={colors.primary} />
        </View>
      </View>

      <View className="mt-3 flex-row rounded-xl bg-muted p-1">
        {PERIODS.map((option) => {
          const active = option.key === period;
          return (
            <Pressable
              key={option.key}
              onPress={() => handlePeriodChange(option.key)}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              className={cn(
                "flex-1 items-center justify-center rounded-lg py-1.5",
                active && "border border-border bg-card"
              )}
            >
              <Text
                variant="small"
                weight={active ? "semibold" : "medium"}
                tone={active ? "primary" : "muted"}
              >
                {option.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {loading && !data ? (
        <View className="mt-4">
          <Skeleton className="h-8 w-36" />
          <Skeleton className="mt-2 h-4 w-28" />
          <Skeleton className="mt-4 h-[168px] w-full rounded-xl" />
        </View>
      ) : error && !data ? (
        <ErrorState
          title="Could not load sales"
          description={error}
          onRetry={() => void load(period)}
          className="py-6"
        />
      ) : data ? (
        <View className="mt-4">
          <Text variant="h2" weight="bold">
            {formatCurrency(data.totalSales)}
          </Text>
          <View className="mt-1 flex-row items-center flex-wrap">
            {growth == null ? (
              <Text variant="small" tone="muted">
                No previous period to compare · {data.completedOrders} completed
              </Text>
            ) : (
              <>
                <View
                  className={cn(
                    "flex-row items-center gap-1 rounded-full px-2 py-0.5",
                    growth >= 0 ? "bg-primary-light" : "bg-danger/10"
                  )}
                >
                  {growth >= 0 ? (
                    <TrendingUp size={12} color={colors.primary} />
                  ) : (
                    <TrendingDown size={12} color={colors.error} />
                  )}
                  <Text
                    variant="small"
                    weight="semibold"
                    tone={growth >= 0 ? "primary" : "danger"}
                  >
                    {`${growth >= 0 ? "+" : ""}${growth.toFixed(1)}%`}
                  </Text>
                </View>
                <Text variant="small" tone="muted" className="ml-2">
                  vs previous period · {data.completedOrders} completed
                </Text>
              </>
            )}
          </View>

          {showEmpty ? (
            <EmptyState
              title="No completed sales yet"
              description="Completed bookings in this period will appear here automatically."
              className="py-8"
            />
          ) : (
            <View className="mt-2">
              <SalesLineChart key={data.period} points={data.points} />
            </View>
          )}
        </View>
      ) : null}
    </Card>
  );
}
