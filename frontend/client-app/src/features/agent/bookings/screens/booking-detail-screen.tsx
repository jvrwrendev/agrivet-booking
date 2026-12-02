import { colors } from "@/theme";
import React, { useCallback, useState } from "react";
import { ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { AlertCircle } from "lucide-react-native";
import {
  useFocusEffect,
  useRoute,
  type RouteProp,
} from "@react-navigation/native";
import { useAuth } from "@/hooks/use-auth";
import {
  getBookingForAgent,
  updateBookingStatus,
} from "@/services/booking.service";
import type { Booking } from "@/types/booking";
import { LoadingState } from "@/components/shared/loading-state";
import { ErrorState } from "@/components/shared/error-state";
import { StatusBadge } from "@/components/shared/status-badge";
import { StatusTimeline } from "@/components/shared/status-timeline";
import { ScreenHeader } from "@/components/shared/screen-header";
import { Card } from "@/components/ui/card";
import { Text } from "@/components/ui/text";
import { Button } from "@/components/ui/button";
import type { AgentStackParamList } from "@/app/navigation/types";

export function BookingDetailScreen() {
  const route = useRoute<RouteProp<AgentStackParamList, "BookingDetail">>();
  const { user } = useAuth();

  const [booking, setBooking] = useState<Booking | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [completing, setCompleting] = useState(false);
  const [completeError, setCompleteError] = useState<string | null>(null);

  const agentId = user?.agentId ?? "";

  const load = useCallback(async () => {
    setError(null);
    try {
      const b = await getBookingForAgent(route.params.bookingId, agentId);
      setBooking(b);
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

  const onMarkCompleted = async () => {
    if (!booking || completing) return;
    setCompleting(true);
    setCompleteError(null);
    try {
      const updated = await updateBookingStatus(booking.id, "completed");
      if (updated) {
        setBooking(updated);
      } else {
        setCompleteError("Booking not found.");
      }
    } catch (updateFailure) {
      setCompleteError(
        updateFailure instanceof Error && updateFailure.message
          ? updateFailure.message
          : "Failed to update booking. Please try again."
      );
    } finally {
      setCompleting(false);
    }
  };

  return (
    <SafeAreaView edges={["top", "bottom"]} className="flex-1 bg-secondary">
      <ScrollView className="flex-1" contentContainerStyle={{ padding: 24 }}>
        <ScreenHeader
          title="Booking Details"
          subtitle="Items, customer information, and status history"
          bleedX={24}
          bleedTop={24}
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
            <View className="flex-row items-center justify-between">
              <View>
                <Text variant="small" tone="muted">
                  Reference
                </Text>
                <Text variant="h2" weight="bold">
                  {booking.reference}
                </Text>
              </View>
              <StatusBadge status={booking.status} />
            </View>

            <Card className="mt-6">
              <Text variant="label" tone="muted">
                CUSTOMER
              </Text>
              <Text weight="semibold" className="mt-1">
                {booking.customerName}
              </Text>
              {booking.customerContact ? (
                <Text variant="small" tone="muted" className="mt-0.5">
                  {booking.customerContact}
                </Text>
              ) : null}
              {booking.customerAddress ? (
                <Text variant="small" tone="muted" className="mt-0.5">
                  {booking.customerAddress}
                </Text>
              ) : null}
              <View className="mt-3 flex-row justify-between">
                <Text variant="small" tone="muted">
                  Booking date
                </Text>
                <Text variant="small" weight="medium">
                  {booking.bookingDate}
                </Text>
              </View>
              <View className="mt-1 flex-row justify-between">
                <Text variant="small" tone="muted">
                  Branch
                </Text>
                <Text variant="small" weight="medium">
                  {booking.branchName}
                </Text>
              </View>
              <View className="mt-1 flex-row justify-between">
                <Text variant="small" tone="muted">
                  Agent
                </Text>
                <Text variant="small" weight="medium">
                  {booking.agentName}
                </Text>
              </View>
              {booking.assignedAdminName ? (
                <View className="mt-1 flex-row justify-between">
                  <Text variant="small" tone="muted">
                    Admin
                  </Text>
                  <Text variant="small" weight="medium">
                    {booking.assignedAdminName}
                  </Text>
                </View>
              ) : null}
            </Card>

            <Card className="mt-4">
              <Text variant="label" tone="muted">
                ITEMS
              </Text>
              {booking.items.map((item) => (
                <View
                  key={item.productId}
                  className="mt-3 flex-row items-center justify-between gap-3"
                >
                  <View className="flex-1">
                    <Text weight="medium">{item.productName}</Text>
                    <Text variant="small" tone="muted">
                      {item.sku} • PHP {item.unitPrice.toLocaleString()} ×{" "}
                      {item.quantity}
                    </Text>
                  </View>
                  <Text weight="semibold">
                    PHP {item.subtotal.toLocaleString()}
                  </Text>
                </View>
              ))}
              <View className="mt-4 border-t border-border pt-3">
                <View className="flex-row justify-between">
                  <Text tone="muted">Total quantity</Text>
                  <Text weight="semibold">{booking.totalQuantity}</Text>
                </View>
                <View className="mt-1 flex-row justify-between">
                  <Text weight="semibold">Total</Text>
                  <Text variant="h3" weight="bold" tone="primary">
                    PHP {booking.totalAmount.toLocaleString()}
                  </Text>
                </View>
              </View>
            </Card>

            {booking.notes ? (
              <Card className="mt-4">
                <Text variant="label" tone="muted">
                  NOTES
                </Text>
                <Text className="mt-1">{booking.notes}</Text>
              </Card>
            ) : null}

            <Card className="mt-4">
              <Text variant="label" tone="muted">
                STATUS HISTORY
              </Text>
              <View className="mt-3">
                <StatusTimeline events={booking.statusHistory ?? []} />
              </View>
            </Card>
          </>
        )}
      </ScrollView>

      {booking?.status === "ready_for_delivery" ? (
        <View className="border-t border-border px-6 pb-3 pt-4">
          {completeError ? (
            <View className="mb-3 flex-row items-start gap-2.5 rounded-md border border-danger/30 bg-danger/5 px-3 py-2.5">
              <AlertCircle
                size={14}
                color={colors.error}
                style={{ marginTop: 2 }}
              />
              <Text variant="small" tone="danger" className="flex-1">
                {completeError}
              </Text>
            </View>
          ) : null}
          <Button
            label="Confirm delivery & complete"
            size="control"
            fullWidth
            loading={completing}
            onPress={() => {
              void onMarkCompleted();
            }}
          />
        </View>
      ) : null}
    </SafeAreaView>
  );
}
