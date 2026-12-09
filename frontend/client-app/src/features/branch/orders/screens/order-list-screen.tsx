import { colors, radius } from "@/theme";
import React, { useCallback, useState } from "react";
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
import { listOrdersForBranch } from "@/services/branch-order.service";
import type { BranchOrder } from "@/types/branch-order";
import { isBranchOrderTerminal } from "@/types/branch-order";
import { Input } from "@/components/ui/input";
import { OrderCard } from "@/components/shared/order-card";
import { Skeleton } from "@/components/ui/skeleton";
import { ErrorState } from "@/components/shared/error-state";
import { EmptyState } from "@/components/shared/empty-state";
import { ModuleHeader } from "@/components/shared/module-header";
import { Text } from "@/components/ui/text";
import type {
  BranchStackParamList,
  BranchTabParamList,
} from "@/app/navigation/types";

type OrderFilter = "all" | "pending" | "completed";

export function OrderListScreen() {
  const navigation =
    useNavigation<NativeStackNavigationProp<BranchStackParamList>>();
  const route = useRoute<RouteProp<BranchTabParamList, "Orders">>();
  const { user } = useAuth();

  const [orders, setOrders] = useState<BranchOrder[]>([]);
  const [query, setQuery] = useState("");
  const [activeFilter, setActiveFilter] = useState<OrderFilter>(
    route.params?.filter ?? "all"
  );
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const branchId = user?.branchId ?? "";

  const load = useCallback(async () => {
    setError(null);
    try {
      const list = await listOrdersForBranch(branchId);
      setOrders(list);
    } catch (loadError) {
      setError(
        loadError instanceof Error && loadError.message
          ? loadError.message
          : "Failed to load orders."
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [branchId]);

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

  useRealtimeRefresh("branch-orders", () => {
    void load();
  });

  const filtered = orders.filter((o) => {
    if (activeFilter === "pending" && isBranchOrderTerminal(o.status)) {
      return false;
    }
    if (activeFilter === "completed" && o.status !== "completed") {
      return false;
    }
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      o.reference.toLowerCase().includes(q) ||
      o.status.toLowerCase().includes(q) ||
      o.branchName.toLowerCase().includes(q)
    );
  });

  return (
    <SafeAreaView edges={["top"]} className="flex-1 bg-background">
      <FlatList
        data={filtered}
        keyExtractor={(o) => o.id}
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
              eyebrow="Manage"
              title="Orders"
              action={
                <Pressable
                  onPress={() => navigation.navigate("OrderCreate")}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel="New order"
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
                placeholder="Search by reference or status"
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
                  accessibilityLabel="Clear order filter"
                  style={{ borderRadius: radius.control }}
                  className="flex-row items-center gap-2 border border-primary/20 bg-primary-light px-3 py-2 active:opacity-70"
                >
                  <Text variant="small" weight="semibold" tone="primary">
                    {activeFilter === "pending"
                      ? "Pending orders"
                      : "Completed orders"}
                  </Text>
                  <X size={14} color={colors.primary} />
                </Pressable>
              </View>
            ) : null}
          </View>
        }
        ListEmptyComponent={
          loading ? (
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
              title="No orders found"
              description={
                query
                  ? "Try a different search term."
                  : activeFilter !== "all"
                    ? "No orders match this filter."
                    : "Create your first branch order to see it here."
              }
              actionLabel={query ? undefined : "Create Order"}
              onAction={
                query ? undefined : () => navigation.navigate("OrderCreate")
              }
            />
          )
        }
        renderItem={({ item }) => (
          <OrderCard
            order={item}
            onPress={() =>
              navigation.navigate("OrderDetail", { orderId: item.id })
            }
          />
        )}
      />
    </SafeAreaView>
  );
}
