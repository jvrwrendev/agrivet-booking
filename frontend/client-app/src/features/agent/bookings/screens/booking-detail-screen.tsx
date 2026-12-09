import { colors } from "@/theme";
import React, { useCallback, useMemo, useState } from "react";
import { Alert, ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { AlertCircle, Calendar, Package, Store, User, UserCheck } from "lucide-react-native";
import {
  useFocusEffect,
  useRoute,
  type RouteProp,
} from "@react-navigation/native";
import { useAuth } from "@/hooks/use-auth";
import { useRealtimeRefresh } from "@/hooks/use-realtime-refresh";
import {
  getBookingForAgent,
  updateBookingStatus,
} from "@/services/booking.service";
import { listProducts } from "@/services/product.service";
import type { Booking } from "@/types/booking";
import type { Product } from "@/types/product";
import { LoadingState } from "@/components/shared/loading-state";
import { ErrorState } from "@/components/shared/error-state";
import { StatusBadge } from "@/components/shared/status-badge";
import { StatusTimeline } from "@/components/shared/status-timeline";
import { ScreenHeader } from "@/components/shared/screen-header";
import { ProductImage } from "@/components/shared/product-image";
import { Card } from "@/components/ui/card";
import { Text } from "@/components/ui/text";
import { Button } from "@/components/ui/button";
import { formatCurrency } from "@/lib/utils";
import type { AgentStackParamList } from "@/app/navigation/types";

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

export function BookingDetailScreen() {
  const route = useRoute<RouteProp<AgentStackParamList, "BookingDetail">>();
  const { user } = useAuth();

  const [booking, setBooking] = useState<Booking | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [confirmingDelivery, setConfirmingDelivery] = useState(false);
  const [deliveryError, setDeliveryError] = useState<string | null>(null);

  const agentId = user?.agentId ?? "";

  const load = useCallback(async () => {
    setError(null);
    try {
      const [b, p] = await Promise.all([
        getBookingForAgent(route.params.bookingId, agentId),
        listProducts().catch(() => [] as Product[]),
      ]);
      setBooking(b);
      setProducts(p);
      if (!b) setError("Booking not found.");
    } catch {
      setError("Failed to load booking.");
    } finally {
      setLoading(false);
    }
  }, [route.params.bookingId, agentId]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load])
  );

  useRealtimeRefresh(["bookings", "products"], () => {
    void load();
  });

  const productImageMap = useMemo(() => {
    const map = new Map<string, string | undefined>();
    for (const p of products) map.set(p.id, p.image);
    return map;
  }, [products]);

  const onConfirmDelivery = async () => {
    if (!booking || confirmingDelivery) return;
    setConfirmingDelivery(true);
    setDeliveryError(null);
    try {
      const updated = await updateBookingStatus(booking.id, "delivered");
      if (updated) {
        setBooking(updated);
      } else {
        setDeliveryError("Booking not found.");
      }
    } catch (updateFailure) {
      setDeliveryError(
        updateFailure instanceof Error && updateFailure.message
          ? updateFailure.message
          : "Failed to confirm delivery. Please try again."
      );
    } finally {
      setConfirmingDelivery(false);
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
          title="Booking Details"
          subtitle="Track booking status, customer, and items"
          bleedX={20}
          bleedTop={20}
        />

        {loading ? (
          <LoadingState label="Loading booking..." />
        ) : error || !booking ? (
          <ErrorState
            description={error ?? "Booking not found."}
            onRetry={() => void load()}
          />
        ) : (
          <>
            <Card className="mt-2 rounded-2xl border border-border/80 bg-card p-5">
              <View className="flex-row items-start justify-between gap-3">
                <View className="flex-1">
                  <Text variant="small" tone="muted">Reference</Text>
                  <Text className="mt-1 text-[22px] font-bold tracking-tight text-foreground">
                    {booking.reference}
                  </Text>
                  <Text variant="small" tone="muted" className="mt-1">
                    Placed on {booking.bookingDate}
                  </Text>
                </View>
                <StatusBadge status={booking.status} />
              </View>
            </Card>

            <Card className="mt-4 rounded-2xl border border-border/80 p-5">
              <Text variant="label" tone="muted" className="mb-1">
                BOOKING INFORMATION
              </Text>
              <InfoRow
                icon={<User size={15} color={colors.textSecondary} />}
                label="Customer"
                value={booking.customerName}
              />
              <InfoRow
                icon={<Store size={15} color={colors.textSecondary} />}
                label="Branch"
                value={booking.branchName}
              />
              <InfoRow
                icon={<Calendar size={15} color={colors.textSecondary} />}
                label="Booking date"
                value={booking.bookingDate}
              />
              <InfoRow
                icon={<Package size={15} color={colors.textSecondary} />}
                label="Total items"
                value={`${booking.totalQuantity}`}
              />
              {booking.assignedAdminName ? (
                <InfoRow
                  icon={<UserCheck size={15} color={colors.textSecondary} />}
                  label="Assigned admin"
                  value={booking.assignedAdminName}
                />
              ) : null}
              {booking.customerContact ? (
                <View className="mt-2 rounded-xl bg-secondary/30 px-3 py-2.5">
                  <Text variant="small" tone="muted">Contact</Text>
                  <Text variant="small" weight="medium" className="mt-0.5">
                    {booking.customerContact}
                  </Text>
                  {booking.customerAddress ? (
                    <>
                      <Text variant="small" tone="muted" className="mt-2">Address</Text>
                      <Text variant="small" weight="medium" className="mt-0.5">
                        {booking.customerAddress}
                      </Text>
                    </>
                  ) : null}
                </View>
              ) : booking.customerAddress ? (
                <View className="mt-2 rounded-xl bg-secondary/30 px-3 py-2.5">
                  <Text variant="small" tone="muted">Address</Text>
                  <Text variant="small" weight="medium" className="mt-0.5">
                    {booking.customerAddress}
                  </Text>
                </View>
              ) : null}
            </Card>

            <Card className="mt-4 rounded-2xl border border-border/80 p-5">
              <View className="mb-3 flex-row items-center justify-between">
                <Text variant="label" tone="muted">
                  BOOKING ITEMS
                </Text>
                <View className="rounded-full bg-secondary/70 px-2.5 py-1">
                  <Text className="text-[11px] font-medium text-muted-foreground">
                    {booking.items.length} {booking.items.length === 1 ? "item" : "items"}
                  </Text>
                </View>
              </View>

              <View className="gap-3">
                {booking.items.map((item) => {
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
                  <Text variant="small" weight="medium">{formatCurrency(booking.subtotal)}</Text>
                </View>
                {booking.discount > 0 ? (
                  <View className="flex-row justify-between py-1">
                    <Text variant="small" tone="muted">Discount</Text>
                    <Text variant="small" weight="medium" tone="danger">
                      -{formatCurrency(booking.discount)}
                    </Text>
                  </View>
                ) : null}
                <View className="mt-1 flex-row items-center justify-between border-t border-border/60 pt-3">
                  <Text weight="semibold">Total</Text>
                  <Text className="text-[18px] font-bold text-primary">
                    {formatCurrency(booking.totalAmount)}
                  </Text>
                </View>
              </View>
            </Card>

            {booking.notes ? (
              <Card className="mt-4 rounded-2xl border border-border/80 p-5">
                <Text variant="label" tone="muted">NOTES</Text>
                <Text className="mt-2 text-[14px] leading-5 text-foreground">
                  {booking.notes}
                </Text>
              </Card>
            ) : null}

            <Card className="mt-4 rounded-2xl border border-border/80 p-5">
              <Text variant="label" tone="muted">STATUS HISTORY</Text>
              <View className="mt-3">
                <StatusTimeline events={booking.statusHistory ?? []} />
              </View>
            </Card>
          </>
        )}
      </ScrollView>

      {booking?.status === "ready_for_delivery" ? (
        <View className="border-t border-border bg-background px-5 py-4">
          {deliveryError ? (
            <View className="mb-3 flex-row items-start gap-2.5 rounded-md border border-danger/30 bg-danger/5 px-3 py-2.5">
              <AlertCircle size={14} color={colors.error} style={{ marginTop: 2 }} />
              <Text variant="small" tone="danger" className="flex-1">
                {deliveryError}
              </Text>
            </View>
          ) : null}
          <Button
            label="Mark as Delivered"
            size="control"
            fullWidth
            loading={confirmingDelivery}
            onPress={() => {
              Alert.alert(
                "Confirm delivery?",
                "Mark this order as delivered. The system admin will complete it after your confirmation.",
                [
                  { text: "Cancel", style: "cancel" },
                  { text: "Confirm Delivery", onPress: () => { void onConfirmDelivery(); } },
                ],
              );
            }}
          />
        </View>
      ) : null}
    </SafeAreaView>
  );
}
