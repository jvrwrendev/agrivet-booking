import { colors, radius } from "@/theme";
import React, { useCallback, useMemo, useState } from "react";
import { FlatList, Pressable, RefreshControl, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Plus, Search, X } from "lucide-react-native";
import {
  useFocusEffect,
  useNavigation,
  useRoute,
  type RouteProp,
} from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useAuth } from "@/hooks/use-auth";
import { useRealtimeRefresh } from "@/hooks/use-realtime-refresh";
import { isTodayInManila } from "@/lib/utils";
import { listBookingsForAgent } from "@/services/booking.service";
import type { Booking } from "@/types/booking";
import { isBookingTerminal } from "@/types/booking";
import { Skeleton } from "@/components/ui/skeleton";
import { ErrorState } from "@/components/shared/error-state";
import { EmptyState } from "@/components/shared/empty-state";
import { StatusBadge } from "@/components/shared/status-badge";
import { ModuleHeader } from "@/components/shared/module-header";
import { Card } from "@/components/ui/card";
import { Text } from "@/components/ui/text";
import { Input } from "@/components/ui/input";
import type {
  AgentStackParamList,
  AgentTabParamList,
} from "@/app/navigation/types";

type BookingFilter = "today" | "pending" | "all";

export function BookingListScreen() {
  const navigation =
    useNavigation<NativeStackNavigationProp<AgentStackParamList>>();
  const route = useRoute<RouteProp<AgentTabParamList, "Bookings">>();
  const { user } = useAuth();

  const [bookings, setBookings] = useState<Booking[]>([]);
  const [query, setQuery] = useState("");
  const [activeFilter, setActiveFilter] = useState<BookingFilter>(
    route.params?.filter ?? "all"
  );
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const agentId = user?.agentId ?? "";

  const load = useCallback(async () => {
    setError(null);
    try {
      setBookings(await listBookingsForAgent(agentId));
    } catch {
      setError("Failed to load your bookings.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [agentId]);

  useFocusEffect(
    useCallback(() => {
      setActiveFilter(route.params?.filter ?? "all");
      void load();
    }, [load, route.params?.filter])
  );

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    void load();
  }, [load]);

  useRealtimeRefresh("bookings", () => {
    void load();
  });

  const normalizedQuery = query.trim().toLowerCase();

  const filteredBookings = useMemo(
    () =>
      bookings.filter((booking) => {
        if (activeFilter === "pending" && isBookingTerminal(booking.status)) {
          return false;
        }
        if (activeFilter === "today" && !isTodayInManila(booking.createdAt)) {
          return false;
        }
        if (!normalizedQuery) return true;
        return (
          booking.customerName.toLowerCase().includes(normalizedQuery) ||
          booking.reference.toLowerCase().includes(normalizedQuery)
        );
      }),
    [bookings, normalizedQuery, activeFilter]
  );

  const header = (
    <View className="mb-4">
      <ModuleHeader
        eyebrow="Manage"
        title="Bookings"
        action={
          <Pressable
            onPress={() => navigation.navigate("BookingCreate")}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="New booking"
            className="h-10 w-10 items-center justify-center rounded-full bg-primary active:opacity-80"
          >
            <Plus size={20} color={colors.white} />
          </Pressable>
        }
      />

      <View className="mt-4">
        <Input
          size="control"
          value={query}
          onChangeText={setQuery}
          placeholder="Search by customer or reference"
          autoCapitalize="none"
          autoCorrect={false}
          leftIcon={<Search size={18} color={colors.textSecondary} />}
        />
      </View>

      {activeFilter !== "all" ? (
        <View className="mt-3 flex-row">
          <Pressable
            onPress={() => setActiveFilter("all")}
            accessibilityRole="button"
            accessibilityLabel="Clear booking filter"
            style={{ borderRadius: radius.control }}
            className="flex-row items-center gap-2 border border-primary/20 bg-primary-light px-3 py-2 active:opacity-70"
          >
            <Text variant="small" weight="semibold" tone="primary">
              {activeFilter === "today" ? "Today's bookings" : "Pending bookings"}
            </Text>
            <X size={14} color={colors.primary} />
          </Pressable>
        </View>
      ) : null}
    </View>
  );

  const empty = loading ? (
    <View className="gap-3 py-2">
      {Array.from({ length: 5 }).map((_, i) => (
        <View key={i} className="rounded-2xl border border-border bg-card p-4">
          <Skeleton className="h-4 w-2/5 rounded-sm" />
          <Skeleton className="mt-2 h-3 w-3/5 rounded-sm" />
          <Skeleton className="mt-3 h-3 w-1/4 rounded-sm" />
        </View>
      ))}
    </View>
  ) : error ? (
    <ErrorState description={error} onRetry={() => void load()} />
  ) : (
    <EmptyState
      title="No bookings found"
      description={
        query
          ? "Try a different search term."
          : activeFilter !== "all"
            ? "No bookings match this filter."
            : "Create your first booking to see it here."
      }
      actionLabel={query ? undefined : "New Booking"}
      onAction={query ? undefined : () => navigation.navigate("BookingCreate")}
    />
  );

  return (
    <SafeAreaView edges={["top"]} className="flex-1 bg-background">
      <FlatList
        data={filteredBookings}
        keyExtractor={(booking) => booking.id}
        contentContainerStyle={{ padding: 16, paddingBottom: 24 }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.primary}
          />
        }
        ListHeaderComponent={header}
        ListEmptyComponent={empty}
        renderItem={({ item }) => (
          <Pressable
            onPress={() =>
              navigation.navigate("BookingDetail", { bookingId: item.id })
            }
            className="active:opacity-90"
          >
            <Card className="mb-2">
              <View className="flex-row items-start justify-between gap-3">
                <View className="flex-1">
                  <Text weight="semibold">{item.customerName}</Text>
                  <Text variant="small" tone="muted" className="mt-0.5">
                    {item.reference} • {item.totalQuantity} item
                    {item.totalQuantity === 1 ? "" : "s"}
                  </Text>
                </View>
                <StatusBadge status={item.status} />
              </View>
              <View className="mt-3 flex-row items-center justify-between">
                <Text variant="small" tone="muted">
                  {item.bookingDate}
                </Text>
                <Text weight="semibold" tone="primary">
                  PHP {item.totalAmount.toLocaleString()}
                </Text>
              </View>
            </Card>
          </Pressable>
        )}
      />
    </SafeAreaView>
  );
}
