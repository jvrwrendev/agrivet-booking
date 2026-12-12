import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  Text as RNText,
  View,
} from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { useFocusEffect } from "@react-navigation/native";
import { TrendingDown, TrendingUp } from "lucide-react-native";
import { colors, radius } from "@/theme";
import { cn, formatCurrency } from "@/lib/utils";
import { Card } from "@/components/ui/card";
import { Text } from "@/components/ui/text";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { getAgentSalesAnalytics } from "@/services/analytics.service";
import { useRealtimeRefresh } from "@/hooks/use-realtime-refresh";
import type {
  AgentSalesAnalytics,
  SalesAnalyticsPeriod,
} from "@/types/analytics";
import { SalesLineChart } from "./sales-line-chart";

const PERIODS: { key: SalesAnalyticsPeriod; label: string }[] = [
  { key: "weekly", label: "Weekly" },
  { key: "monthly", label: "Monthly" },
  { key: "yearly", label: "Yearly" },
];

/** Shift a `YYYY-MM-DD` period start by one period in either direction. */
function shiftPeriod(
  dateKey: string,
  period: SalesAnalyticsPeriod,
  delta: number,
): string {
  const date = new Date(`${dateKey}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return dateKey;
  if (period === "weekly") date.setUTCDate(date.getUTCDate() + 7 * delta);
  else if (period === "monthly") date.setUTCMonth(date.getUTCMonth() + delta);
  else date.setUTCFullYear(date.getUTCFullYear() + delta);
  return date.toISOString().slice(0, 10);
}

function formatPeriodLabel(
  period: SalesAnalyticsPeriod,
  start?: string,
  end?: string,
): string {
  if (!start || !end) {
    return period === "weekly"
      ? "This week"
      : period === "monthly"
        ? "This month"
        : "This year";
  }
  const startDate = new Date(`${start}T00:00:00Z`);
  const endDate = new Date(`${end}T00:00:00Z`);
  if (period === "yearly") {
    return new Intl.DateTimeFormat("en-PH", {
      year: "numeric",
      timeZone: "UTC",
    }).format(startDate);
  }
  if (period === "monthly") {
    return new Intl.DateTimeFormat("en-PH", {
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    }).format(startDate);
  }
  const day = (date: Date) =>
    new Intl.DateTimeFormat("en-PH", {
      month: "short",
      day: "numeric",
      timeZone: "UTC",
    }).format(date);
  return `${day(startDate)} – ${day(endDate)}, ${endDate.getUTCFullYear()}`;
}

interface SalesAnalyticsCardProps {
  /** Increment to request a refresh (e.g. from pull-to-refresh). */
  refreshKey?: number;
}

export function SalesAnalyticsCard({
  refreshKey = 0,
}: SalesAnalyticsCardProps) {
  const [period, setPeriod] = useState<SalesAnalyticsPeriod>("weekly");
  // null = the current period; a date string selects an older period.
  const [anchor, setAnchor] = useState<string | null>(null);
  const [data, setData] = useState<AgentSalesAnalytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const requestId = useRef(0);
  const lastRefreshKey = useRef(refreshKey);

  // Used for the swipe transition animation.
  const translateX = useSharedValue(0);

  const load = useCallback(
    async (
      target: SalesAnalyticsPeriod,
      targetAnchor?: string | null,
      options?: { silent?: boolean },
    ) => {
      const id = requestId.current + 1;
      requestId.current = id;
      if (!options?.silent) {
        setLoading(true);
        setError(null);
      }
      try {
        const result = await getAgentSalesAnalytics(
          target,
          targetAnchor ?? undefined,
        );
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

  // Refresh when the tab regains focus; live updates arrive over the
  // realtime connection instead of continuous polling.
  useFocusEffect(
    useCallback(() => {
      void load(period, anchor);
    }, [load, period, anchor])
  );

  useRealtimeRefresh(["bookings", "branch-orders"], () => {
    void load(period, anchor, { silent: true });
  });

  // Pull-to-refresh from the dashboard.
  useEffect(() => {
    if (lastRefreshKey.current === refreshKey) return;
    lastRefreshKey.current = refreshKey;
    void load(period, anchor, { silent: true });
  }, [refreshKey, load, period, anchor]);

  const handlePeriodChange = (next: SalesAnalyticsPeriod) => {
    if (next === period) return;
    setData(null);
    setError(null);
    setLoading(true);
    setAnchor(null);
    setPeriod(next);
  };

  const goPreviousPeriod = useCallback(() => {
    const base = data?.periodStart ?? anchor;
    if (!base) return;
    setAnchor(shiftPeriod(base, period, -1));
  }, [data, anchor, period]);

  const goNextPeriod = useCallback(() => {
    if (!data || data.isCurrentPeriod) return;
    setAnchor(shiftPeriod(data.periodStart, period, 1));
  }, [data, period]);

  const panGesture = Gesture.Pan()
    .activeOffsetX([-12, 12])
    .failOffsetY([-8, 8])
    .onUpdate((event) => {
      // eslint-disable-next-line react-hooks/immutability -- Reanimated shared value is intentionally mutable.
      translateX.value = event.translationX;
    })
    .onEnd((event) => {
      const velocity = event.velocityX;
      const distance = event.translationX;
      const shouldSwipe =
        Math.abs(distance) > 50 || Math.abs(velocity) > 500;
      if (shouldSwipe) {
        if (distance < 0) runOnJS(goNextPeriod)();
        else runOnJS(goPreviousPeriod)();
      }
      // eslint-disable-next-line react-hooks/immutability -- Reanimated shared value is intentionally mutable.
      translateX.value = withTiming(0, { duration: 220 });
    });

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.value }],
  }));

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
      </View>

      <View
        style={{ borderRadius: radius.control }}
        className="mt-3 flex-row bg-muted p-1"
      >
        {PERIODS.map((option) => {
          const active = option.key === period;
          return (
            <Pressable
              key={option.key}
              onPress={() => handlePeriodChange(option.key)}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              style={{ borderRadius: radius.control }}
              className={cn(
                "flex-1 items-center justify-center py-1.5",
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

      <View className="mt-3 items-center">
        <View className="flex-row items-center justify-center gap-2 px-2">
          <RNText
            className="text-[13px] font-semibold text-foreground"
            style={{ fontFamily: "Inter_600SemiBold" }}
          >
            {formatPeriodLabel(period, data?.periodStart, data?.periodEnd)}
          </RNText>
          {loading ? (
            <ActivityIndicator size="small" color={colors.primary} />
          ) : null}
        </View>
      </View>

      <GestureDetector gesture={panGesture}>
        <Animated.View style={animatedStyle}>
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
              onRetry={() => void load(period, anchor)}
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
                  <SalesLineChart
                    key={`${data.period}-${data.periodStart}`}
                    points={data.points}
                    period={data.period}
                  />
                </View>
              )}
            </View>
          ) : null}
        </Animated.View>
      </GestureDetector>
    </Card>
  );
}
