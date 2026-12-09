import React, { useEffect, useMemo, useState } from "react";
import { Alert, ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useNavigation, useRoute, type RouteProp } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { AlertCircle, Calendar, Package, Store, UserCheck } from "lucide-react-native";
import { useAuth } from "@/hooks/use-auth";
import { useRealtimeRefresh } from "@/hooks/use-realtime-refresh";
import { getOrderForBranch, updateBranchOrderStatus } from "@/services/branch-order.service";
import { listProducts } from "@/services/product.service";
import type { BranchOrder } from "@/types/branch-order";
import type { Product } from "@/types/product";
import { Text } from "@/components/ui/text";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/shared/status-badge";
import { StatusTimeline } from "@/components/shared/status-timeline";
import { ScreenHeader } from "@/components/shared/screen-header";
import { LoadingState } from "@/components/shared/loading-state";
import { ErrorState } from "@/components/shared/error-state";
import { ProductImage } from "@/components/shared/product-image";
import { formatCurrency } from "@/lib/utils";
import { colors } from "@/theme";
import type { BranchStackParamList } from "@/app/navigation/types";

function InfoRow({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
}) {
  return (
    <View className="flex-row items-center justify-between py-2">
      <View className="flex-row items-center gap-2.5">
        <View className="h-8 w-8 items-center justify-center rounded-full bg-secondary/60">
          {icon}
        </View>
        <Text variant="small" tone="muted">
          {label}
        </Text>
      </View>
      <Text variant="small" weight="medium" className="flex-1 text-right" numberOfLines={1}>
        {value}
      </Text>
    </View>
  );
}

export function OrderDetailScreen() {
  const navigation =
    useNavigation<NativeStackNavigationProp<BranchStackParamList>>();
  const route = useRoute<RouteProp<BranchStackParamList, "OrderDetail">>();
  const { user } = useAuth();

  const [order, setOrder] = useState<BranchOrder | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [confirmingReceipt, setConfirmingReceipt] = useState(false);
  const [receiptError, setReceiptError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const fetchOrder = async () => {
      setLoading(true);
      setError(null);
      try {
        const [o, p] = await Promise.all([
          getOrderForBranch(route.params.orderId, user?.branchId ?? ""),
          listProducts().catch(() => [] as Product[]),
        ]);
        if (cancelled) return;
        setOrder(o);
        setProducts(p);
        if (!o) setError("Order not found.");
      } catch (loadError) {
        if (cancelled) return;
        setError(
          loadError instanceof Error && loadError.message
            ? loadError.message
            : "Failed to load order."
        );
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void fetchOrder();
    return () => {
      cancelled = true;
    };
  }, [route.params.orderId, user?.branchId, reloadKey]);

  useRealtimeRefresh(["branch-orders", "products"], () => {
    setReloadKey((k) => k + 1);
  });

  const productImageMap = useMemo(() => {
    const map = new Map<string, string | undefined>();
    for (const p of products) map.set(p.id, p.image);
    return map;
  }, [products]);

  const onConfirmReceipt = async () => {
    if (!order || confirmingReceipt) return;
    setConfirmingReceipt(true);
    setReceiptError(null);
    try {
      const updated = await updateBranchOrderStatus(order.id, "received");
      if (updated) setOrder(updated);
      else setReceiptError("Order not found.");
    } catch (e) {
      setReceiptError(e instanceof Error && e.message ? e.message : "Failed to confirm receipt. Please try again.");
    } finally {
      setConfirmingReceipt(false);
    }
  };

  return (
    <SafeAreaView edges={["top", "bottom"]} className="flex-1 bg-background">
      <ScrollView
        className="flex-1"
        contentContainerStyle={{ padding: 20, paddingBottom: 24 }}
        showsVerticalScrollIndicator={false}
      >
        <ScreenHeader
          title="Order Details"
          subtitle="Track your branch order status and items"
          bleedX={20}
          bleedTop={20}
          transparent
        />

        {loading ? (
          <LoadingState label="Loading order..." />
        ) : error || !order ? (
          <ErrorState
            description={error ?? "Order not found."}
            onRetry={() => setReloadKey((k) => k + 1)}
          />
        ) : (
          <>
            <Card className="mt-2 rounded-2xl border border-border/80 bg-card p-5">
              <View className="flex-row items-start justify-between gap-3">
                <View className="flex-1">
                  <Text variant="small" tone="muted">
                    Reference
                  </Text>
                  <Text className="mt-1 text-[22px] font-bold tracking-tight text-foreground">
                    {order.reference}
                  </Text>
                  <Text variant="small" tone="muted" className="mt-1">
                    Placed on {order.orderDate}
                  </Text>
                </View>
                <StatusBadge status={order.status} />
              </View>

              {order.status === "pending" ? (
                <View className="mt-4 rounded-xl bg-primary-light/50 px-3.5 py-3">
                  <Text className="text-[13px] font-medium text-primary">
                    Your order is pending review by a system administrator.
                  </Text>
                </View>
              ) : null}
            </Card>

            <Card className="mt-4 rounded-2xl border border-border/80 p-5">
              <Text variant="label" tone="muted" className="mb-1">
                ORDER INFORMATION
              </Text>
              <InfoRow
                icon={<Store size={15} color={colors.textSecondary} />}
                label="Branch"
                value={order.branchName}
              />
              <InfoRow
                icon={<Calendar size={15} color={colors.textSecondary} />}
                label="Order date"
                value={order.orderDate}
              />
              <InfoRow
                icon={<Package size={15} color={colors.textSecondary} />}
                label="Total items"
                value={`${order.totalQuantity}`}
              />
              {order.assignedAdminName ? (
                <InfoRow
                  icon={<UserCheck size={15} color={colors.textSecondary} />}
                  label="Assigned to"
                  value={order.assignedAdminName}
                />
              ) : null}
            </Card>

            <Card className="mt-4 rounded-2xl border border-border/80 p-5">
              <View className="mb-3 flex-row items-center justify-between">
                <Text variant="label" tone="muted">
                  ORDER ITEMS
                </Text>
                <View className="rounded-full bg-secondary/70 px-2.5 py-1">
                  <Text className="text-[11px] font-medium text-muted-foreground">
                    {order.items.length} {order.items.length === 1 ? "item" : "items"}
                  </Text>
                </View>
              </View>

              <View className="gap-3">
                {order.items.map((item) => {
                  const image = productImageMap.get(item.productId);
                  return (
                    <View
                      key={item.productId}
                      className="flex-row items-center gap-3 rounded-xl border border-border/60 bg-background/60 p-3"
                    >
                      <ProductImage
                        source={image}
                        className="h-16 w-16 rounded-xl border border-border/60 bg-secondary/40"
                        iconSize={22}
                      />
                      <View className="flex-1">
                        <Text weight="semibold" numberOfLines={2} className="text-[14px] leading-5">
                          {item.productName}
                        </Text>
                        <Text variant="small" tone="muted" className="mt-0.5" numberOfLines={1}>
                          SKU: {item.sku || "—"}
                        </Text>
                        <Text variant="small" tone="muted" className="mt-1">
                          {formatCurrency(item.unitPrice)} × {item.quantity}
                        </Text>
                      </View>
                      <View className="items-end">
                        <Text weight="semibold" className="text-[14px] text-foreground">
                          {formatCurrency(item.subtotal)}
                        </Text>
                      </View>
                    </View>
                  );
                })}
              </View>

              <View className="mt-4 rounded-xl bg-secondary/30 px-4 py-3">
                <View className="flex-row justify-between py-1">
                  <Text variant="small" tone="muted">Subtotal</Text>
                  <Text variant="small" weight="medium">{formatCurrency(order.subtotal)}</Text>
                </View>
                {order.discount > 0 ? (
                  <View className="flex-row justify-between py-1">
                    <Text variant="small" tone="muted">Discount</Text>
                    <Text variant="small" weight="medium" tone="danger">
                      -{formatCurrency(order.discount)}
                    </Text>
                  </View>
                ) : null}
                <View className="mt-1 flex-row items-center justify-between border-t border-border/60 pt-3">
                  <Text weight="semibold">Total</Text>
                  <Text className="text-[18px] font-bold text-primary">
                    {formatCurrency(order.totalAmount)}
                  </Text>
                </View>
              </View>
            </Card>

            {order.notes ? (
              <Card className="mt-4 rounded-2xl border border-border/80 p-5">
                <Text variant="label" tone="muted">
                  NOTES
                </Text>
                <Text className="mt-2 text-[14px] leading-5 text-foreground">
                  {order.notes}
                </Text>
              </Card>
            ) : null}

            <Card className="mt-4 rounded-2xl border border-border/80 p-5">
              <Text variant="label" tone="muted">
                STATUS HISTORY
              </Text>
              <View className="mt-3">
                <StatusTimeline events={order.statusHistory ?? []} />
              </View>
            </Card>
          </>
        )}
      </ScrollView>

      {order?.status === "ready_for_delivery" ? (
        <View className="border-t border-border bg-background px-5 py-4">
          {receiptError ? (
            <View className="mb-3 flex-row items-start gap-2.5 rounded-md border border-danger/30 bg-danger/5 px-3 py-2.5">
              <AlertCircle size={14} color={colors.error} style={{ marginTop: 2 }} />
              <Text variant="small" tone="danger" className="flex-1">
                {receiptError}
              </Text>
            </View>
          ) : null}
          <Button
            label="Received Order"
            size="control"
            fullWidth
            loading={confirmingReceipt}
            onPress={() => {
              Alert.alert(
                "Mark order as received?",
                "Confirm that this branch order has been received. The system admin will complete it after your confirmation.",
                [
                  { text: "Cancel", style: "cancel" },
                  { text: "Received Order", onPress: () => { void onConfirmReceipt(); } },
                ],
              );
            }}
          />
        </View>
      ) : order ? (
        <View className="border-t border-border bg-background px-5 py-4">
          <Button
            label="Return to Home"
            variant="outline"
            size="control"
            fullWidth
            onPress={() => navigation.navigate("BranchTabs", { screen: "Dashboard" })}
          />
        </View>
      ) : null}
    </SafeAreaView>
  );
}
