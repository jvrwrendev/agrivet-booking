import { colors } from "@/theme";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { FlatList, Pressable, RefreshControl, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import {
  Plus,
  CalendarCheck,
  Clock,
  Users,
  ClipboardList,
} from "lucide-react-native";
import { useNavigation, type NavigationProp } from "@react-navigation/native";
import { useAuth } from "@/hooks/use-auth";
import { listBookingsForAgent } from "@/services/booking.service";
import { listCustomersForAgent } from "@/services/customer.service";
import type { Booking } from "@/types/booking";
import type {
  AgentStackParamList,
  AgentTabParamList,
} from "@/app/navigation/types";
import { LoadingState } from "@/components/shared/loading-state";
import { Skeleton } from "@/components/ui/skeleton";
import { ErrorState } from "@/components/shared/error-state";
import { EmptyState } from "@/components/shared/empty-state";
import { ModuleHeader } from "@/components/shared/module-header";
import { LocationTrackingIndicator } from "@/components/shared/location-tracking-indicator";
import {
  NotificationBell,
  type NotificationItem,
} from "@/components/shared/notification-bell";
import { Card } from "@/components/ui/card";
import { Text } from "@/components/ui/text";
import { Button } from "@/components/ui/button";
import { SearchInput } from "@/components/ui/search-input";
import { StatCard } from "@/components/shared/stat-card";
import { SectionHeader } from "@/components/ui/section-header";
import { formatDateTime } from "@/lib/utils";
import { SalesAnalyticsCard } from "./components/sales-analytics-card";
import { useRealtimeRefresh } from "@/hooks/use-realtime-refresh";

export function AgentDashboardScreen() {
  const navigation =
    useNavigation<NavigationProp<AgentStackParamList & AgentTabParamList>>();
  const { user } = useAuth();

  const [bookings, setBookings] = useState<Booking[]>([]);
  const [customerCount, setCustomerCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [analyticsRefreshKey, setAnalyticsRefreshKey] = useState(0);
  const agentId = user?.agentId ?? "";

  const load = useCallback(async () => {
    setError(null);
    try {
      const [b, c] = await Promise.all([
        listBookingsForAgent(agentId),
        listCustomersForAgent(agentId),
      ]);
      setBookings(b);
      setCustomerCount(c.length);
    } catch {
      setError("Failed to load data.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [agentId]);

  useEffect(() => {
    void (async () => {
      await load();
    })();
  }, [load]);

  useRealtimeRefresh(["bookings", "products", "customers"], () => {
    void load();
    setAnalyticsRefreshKey((key) => key + 1);
  });

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    setAnalyticsRefreshKey((key) => key + 1);
    void load();
  }, [load]);

  const recent = useMemo(
    () =>
      [...bookings]
        .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))
        .slice(0, 5),
    [bookings]
  );

  const todaysBookings = useMemo(() => {
    const today = new Date().toDateString();
    return bookings.filter(
      (b) => new Date(b.bookingDate || b.createdAt).toDateString() === today
    ).length;
  }, [bookings]);

  const pendingBookings = useMemo(
    () => bookings.filter((b) => b.status === "pending").length,
    [bookings]
  );

  const statCards = [
    {
      label: "Today's Bookings",
      value: todaysBookings,
      tone: "primary" as const,
      icon: <CalendarCheck size={16} color={colors.primary} />,
    },
    {
      label: "Pending",
      value: pendingBookings,
      tone: "warning" as const,
      icon: <Clock size={16} color={colors.warning} />,
    },
    {
      label: "Customers",
      value: customerCount,
      tone: "info" as const,
      icon: <Users size={16} color={colors.info} />,
    },
    {
      label: "Total Bookings",
      value: bookings.length,
      tone: "default" as const,
      icon: <ClipboardList size={16} color={colors.text} />,
    },
  ];

  const notifications = useMemo<NotificationItem[]>(() => {
    const items: NotificationItem[] = [];

    if (pendingBookings > 0) {
      items.push({
        id: "pending-bookings",
        title: "Pending bookings",
        description: `${pendingBookings} booking${pendingBookings === 1 ? "" : "s"} awaiting your confirmation.`,
        tone: "warning",
      });
    }

    recent.slice(0, 4).forEach((booking) => {
      items.push({
        id: booking.id,
        title: booking.reference,
        description: `${booking.customerName} · ${booking.status}`,
        time: formatDateTime(booking.createdAt),
        tone:
          booking.status === "pending"
            ? "warning"
            : booking.status === "ready" || booking.status === "completed"
              ? "primary"
              : "info",
      });
    });

    if (items.length === 0) {
      items.push({
        id: "all-clear",
        title: "You're all caught up",
        description: "No recent activity on your bookings.",
        tone: "muted",
        unread: false,
      });
    }

    return items;
  }, [pendingBookings, recent]);

  const searchResults = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return null;
    return bookings.filter((b) => {
      if (b.reference.toLowerCase().includes(q)) return true;
      if (b.customerName.toLowerCase().includes(q)) return true;
      if (b.status.toLowerCase().includes(q)) return true;
      return b.items.some(
        (i) =>
          i.productName.toLowerCase().includes(q) ||
          i.sku.toLowerCase().includes(q)
      );
    });
  }, [bookings, query]);

  const displayedBookings = searchResults ?? recent;

  return (
    <SafeAreaView edges={["top"]} className="flex-1 bg-primary-dark">
      <StatusBar style="light" />
      <FlatList
        className="bg-background"
        data={displayedBookings}
        keyExtractor={(b) => b.id}
        contentContainerStyle={{ padding: 16, paddingBottom: 24 }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.primary}
          />
        }
        ListHeaderComponent={
          <View className="mb-4">
            <ModuleHeader
              eyebrow="Welcome back"
              title={user?.fullName ?? "Agent"}
              subtitle="Manage your customers and bookings."
              avatarName={user?.fullName ?? "Agent"}
              tone="dark"
              action={
                <NotificationBell
                  items={notifications}
                  onPress={() => navigation.navigate("Notifications", { items: notifications, role: "agent" })}
                  tone="dark"
                />
              }
              className="mb-5"
            />
            <View className="mb-5">
              <LocationTrackingIndicator />
            </View>

            <View className="flex-row flex-wrap gap-3">
              {loading && bookings.length === 0
                ? Array.from({ length: 4 }).map((_, i) => (
                    <View key={i} className="min-w-[45%] flex-1 rounded-2xl border border-border bg-card p-4">
                      <Skeleton className="h-4 w-20 rounded-sm" />
                      <Skeleton className="mt-3 h-7 w-14 rounded-sm" />
                      <Skeleton className="mt-2 h-3 w-24 rounded-sm" />
                    </View>
                  ))
                : statCards.map((stat) => (
                    <StatCard
                      key={stat.label}
                      label={stat.label}
                      value={stat.value}
                      tone={stat.tone}
                      icon={stat.icon}
                      className="min-w-[45%]"
                    />
                  ))}
            </View>

            <View className="mt-5">
              <SalesAnalyticsCard refreshKey={analyticsRefreshKey} />
            </View>

            <View className="mt-4">
              <SearchInput
                value={query}
                onChangeText={setQuery}
                placeholder="Search bookings, customers, items..."
              />
            </View>

            <View className="mt-5">
              <Button
                label="New Booking"
                size="md"
                leftIcon={<Plus size={16} color={colors.white} />}
                onPress={() => navigation.navigate("BookingCreate")}
              />
            </View>

            <View className="mt-6">
              <SectionHeader
                title={
                  searchResults
                    ? `Search results (${searchResults.length})`
                    : "Recent Bookings"
                }
                subtitle={
                  searchResults
                    ? "Matches across references, customers, and items"
                    : "Latest transactions you created"
                }
              />
            </View>
          </View>
        }
        ListEmptyComponent={
          loading ? (
            <LoadingState label="Loading bookings..." />
          ) : error ? (
            <ErrorState description={error} onRetry={() => void load()} />
          ) : searchResults ? (
            <EmptyState
              title="No matches found"
              description="Try a different reference, customer, or product name."
            />
          ) : (
            <EmptyState
              title="No bookings yet"
              description="Create your first booking to see it here."
              actionLabel="Create Booking"
              onAction={() => navigation.navigate("BookingCreate")}
            />
          )
        }
        renderItem={({ item }) => (
          <Pressable
            onPress={() =>
              navigation.navigate("BookingDetail", { bookingId: item.id })
            }
            accessibilityRole="button"
            accessibilityLabel={`Open booking ${item.reference}`}
            className="active:opacity-80"
          >
            <Card className="mb-2">
              <View className="flex-row items-center justify-between">
                <View className="flex-1">
                  <Text weight="semibold">{item.customerName}</Text>
                  <Text variant="small" tone="muted" className="mt-0.5">
                    {item.reference}
                  </Text>
                </View>
                <Text weight="semibold" tone="primary">
                  {item.status}
                </Text>
              </View>
            </Card>
          </Pressable>
        )}
      />
    </SafeAreaView>
  );
}
