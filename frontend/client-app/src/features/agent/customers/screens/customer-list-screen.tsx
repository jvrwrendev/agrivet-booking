import { colors } from "@/theme";
import React, { useCallback, useState } from "react";
import { FlatList, Pressable, RefreshControl, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Plus, Search, UserRound } from "lucide-react-native";
import { useFocusEffect, useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useAuth } from "@/hooks/use-auth";
import { useRealtimeRefresh } from "@/hooks/use-realtime-refresh";
import { listCustomersForAgent } from "@/services/customer.service";
import type { Customer } from "@/types/customer";
import { Skeleton } from "@/components/ui/skeleton";
import { ErrorState } from "@/components/shared/error-state";
import { EmptyState } from "@/components/shared/empty-state";
import { ModuleHeader } from "@/components/shared/module-header";
import { Card } from "@/components/ui/card";
import { Text } from "@/components/ui/text";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import type { AgentStackParamList } from "@/app/navigation/types";

export function CustomerListScreen() {
  const navigation =
    useNavigation<NativeStackNavigationProp<AgentStackParamList>>();
  const { user } = useAuth();

  const [customers, setCustomers] = useState<Customer[]>([]);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const agentId = user?.agentId ?? "";

  const load = useCallback(async () => {
    setError(null);
    try {
      const list = await listCustomersForAgent(agentId);
      setCustomers(list);
    } catch {
      setError("Failed to load customers.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [agentId]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load])
  );

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    void load();
  }, [load]);

  useRealtimeRefresh(["customers"], () => {
    void load();
  });

  const filtered = customers.filter((c) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      c.fullName.toLowerCase().includes(q) ||
      c.contactNumber.toLowerCase().includes(q)
    );
  });

  return (
    <SafeAreaView edges={["top"]} className="flex-1 bg-background">
      <FlatList
        data={filtered}
        keyExtractor={(c) => c.id}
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
              title="Customers"
              action={
                <Pressable
                  onPress={() => navigation.navigate("CustomerAdd")}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel="Add customer"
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
                placeholder="Search by name or contact number"
                autoCapitalize="none"
                autoCorrect={false}
                leftIcon={<Search size={18} color={colors.textSecondary} />}
              />
            </View>
          </View>
        }
        ListEmptyComponent={
          loading ? (
            <View className="gap-3 py-2">
              {Array.from({ length: 5 }).map((_, i) => (
                <View key={i} className="rounded-2xl border border-border bg-card p-4">
                  <Skeleton className="h-4 w-2/5 rounded-sm" />
                  <Skeleton className="mt-2 h-3 w-3/5 rounded-sm" />
                  <Skeleton className="mt-3 h-3 w-1/3 rounded-sm" />
                </View>
              ))}
            </View>
          ) : error ? (
            <ErrorState description={error} onRetry={() => void load()} />
          ) : (
            <EmptyState
              title="No customers found"
              description={
                query
                  ? "Try a different search term."
                  : "Add your first customer to get started."
              }
              actionLabel={query ? undefined : "Add Customer"}
              onAction={
                query ? undefined : () => navigation.navigate("CustomerAdd")
              }
            />
          )
        }
        renderItem={({ item }) => (
          <Pressable
            onPress={() =>
              navigation.navigate("CustomerDetail", { customerId: item.id })
            }
            className="active:opacity-90"
          >
            <Card className="mb-2">
              <View className="flex-row items-center gap-3">
                <View className="h-10 w-10 items-center justify-center rounded-full bg-primary-light">
                  <UserRound size={18} color={colors.primary} />
                </View>
                <View className="flex-1">
                  <Text weight="semibold">{item.fullName}</Text>
                  <Text variant="small" tone="muted" className="mt-0.5">
                    {item.contactNumber}
                  </Text>
                </View>
                <Badge
                  label={item.status}
                  tone={item.status === "active" ? "success" : "muted"}
                />
              </View>
            </Card>
          </Pressable>
        )}
      />
    </SafeAreaView>
  );
}
