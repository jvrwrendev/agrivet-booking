import React from "react";
import { ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useNavigation, useRoute, type RouteProp } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import {
  CalendarDays,
  CheckCircle2,
  Home,
  Package,
  Plus,
  ReceiptText,
  Store,
  User,
} from "lucide-react-native";

import { colors } from "@/theme";
import { Text } from "@/components/ui/text";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/shared/status-badge";
import { formatDateTime } from "@/lib/utils";
import type { OrderSuccessParams } from "@/app/navigation/types";

/** Two-decimal peso formatting keeps unit prices and totals exact. */
function peso(value: number): string {
  return `PHP ${new Intl.NumberFormat("en-PH", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value)}`;
}

type OrderSuccessRoute = RouteProp<
  { OrderSuccess: OrderSuccessParams },
  "OrderSuccess"
>;

export function OrderSuccessScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<any>>();
  const route = useRoute<OrderSuccessRoute>();
  const { kind, order } = route.params;

  const goHome = () => {
    if (kind === "agent") {
      navigation.navigate("AgentTabs", { screen: "Dashboard" });
    } else {
      navigation.navigate("BranchTabs", { screen: "Dashboard" });
    }
  };

  const createAnother = () => {
    if (kind === "agent") {
      // A fresh agent order starts with customer selection.
      navigation.replace("BookingCreate");
    } else {
      navigation.replace("OrderCreate", { initialStep: "products" });
    }
  };

  const items = order.items;

  return (
    <SafeAreaView edges={["top", "bottom"]} className="flex-1 bg-background">
      <ScrollView
        className="flex-1"
        contentContainerStyle={{ padding: 20, paddingBottom: 16 }}
        showsVerticalScrollIndicator={false}
      >
        <View className="items-center pt-6">
          <View className="h-20 w-20 items-center justify-center rounded-full bg-primary-light">
            <CheckCircle2 size={44} color={colors.primary} />
          </View>
          <Text variant="h1" weight="bold" className="mt-4 text-center">
            Order Successfully Placed!
          </Text>
          <Text tone="muted" className="mt-2 max-w-[320px] text-center leading-5">
            Your {kind === "agent" ? "booking" : "branch order"} has been
            submitted and is now waiting for administrator review.
          </Text>
        </View>

        <Card className="mt-6 rounded-2xl border border-border/80 p-5">
          <View className="flex-row items-start justify-between gap-3">
            <View className="flex-1">
              <Text variant="label" tone="muted">
                ORDER REFERENCE
              </Text>
              <Text className="mt-1 text-[20px] font-bold tracking-tight text-foreground">
                {order.reference}
              </Text>
            </View>
            <StatusBadge status={order.status} />
          </View>
          <View className="mt-4 flex-row items-center gap-2">
            <CalendarDays size={15} color={colors.textSecondary} />
            <Text variant="small" tone="muted">
              {formatDateTime(order.createdAt)}
            </Text>
          </View>
        </Card>

        <Card className="mt-4 rounded-2xl border border-border/80 p-5">
          <View className="mb-3 flex-row items-center gap-2">
            {kind === "agent" ? (
              <User size={16} color={colors.primary} />
            ) : (
              <Store size={16} color={colors.primary} />
            )}
            <Text variant="label" tone="muted">
              {kind === "agent" ? "CUSTOMER" : "BRANCH"}
            </Text>
          </View>
          {kind === "agent" ? (
            <>
              <Text weight="semibold">{order.customerName}</Text>
              {order.customerContact ? (
                <Text variant="small" tone="muted" className="mt-1">
                  {order.customerContact}
                </Text>
              ) : null}
              {order.customerAddress ? (
                <Text variant="small" tone="muted" className="mt-1">
                  {order.customerAddress}
                </Text>
              ) : null}
            </>
          ) : (
            <>
              <Text weight="semibold">{order.branchName}</Text>
              {order.branchManager ? (
                <Text variant="small" tone="muted" className="mt-1">
                  Manager: {order.branchManager}
                </Text>
              ) : null}
              {order.branchContact ? (
                <Text variant="small" tone="muted" className="mt-1">
                  {order.branchContact}
                </Text>
              ) : null}
              {order.branchAddress ? (
                <Text variant="small" tone="muted" className="mt-1">
                  {order.branchAddress}
                </Text>
              ) : null}
            </>
          )}
        </Card>

        <Card className="mt-4 rounded-2xl border border-border/80 p-5">
          <View className="mb-3 flex-row items-center gap-2">
            <Package size={16} color={colors.primary} />
            <Text variant="label" tone="muted">
              ORDERED PRODUCTS
            </Text>
          </View>

          <View className="gap-3">
            {items.map((item, index) => (
              <View
                key={`${item.productName}-${index}`}
                className="flex-row items-start justify-between gap-3 border-b border-border/50 pb-3 last:border-0 last:pb-0"
              >
                <View className="flex-1">
                  <Text weight="medium" numberOfLines={2}>
                    {item.productName}
                  </Text>
                  <Text variant="small" tone="muted" className="mt-0.5">
                    {item.quantity} × {peso(item.unitPrice)}
                  </Text>
                </View>
                <Text weight="semibold">{peso(item.subtotal)}</Text>
              </View>
            ))}
          </View>

          <View className="mt-4 border-t border-border pt-3">
            <View className="flex-row items-center justify-between py-0.5">
              <Text variant="small" tone="muted">
                Total quantity
              </Text>
              <Text variant="small" weight="medium">
                {order.totalQuantity}
              </Text>
            </View>
            {order.discount > 0 ? (
              <View className="flex-row items-center justify-between py-0.5">
                <Text variant="small" tone="muted">
                  Discount
                </Text>
                <Text variant="small" weight="medium" tone="danger">
                  -{peso(order.discount)}
                </Text>
              </View>
            ) : null}
            <View className="mt-2 flex-row items-center justify-between border-t border-border/60 pt-3">
              <View className="flex-row items-center gap-1.5">
                <ReceiptText size={15} color={colors.textSecondary} />
                <Text weight="semibold">Final amount</Text>
              </View>
              <Text variant="h3" weight="bold" tone="primary">
                {peso(order.totalAmount)}
              </Text>
            </View>
          </View>
        </Card>
      </ScrollView>

      <View className="gap-3 border-t border-border bg-background px-5 py-4">
        <Button
          label="Go to Home"
          size="control"
          fullWidth
          leftIcon={<Home size={18} color={colors.white} />}
          onPress={goHome}
        />
        <Button
          label="Create Another Order"
          variant="outline"
          size="control"
          fullWidth
          leftIcon={<Plus size={18} color={colors.primary} />}
          onPress={createAnother}
        />
      </View>
    </SafeAreaView>
  );
}
