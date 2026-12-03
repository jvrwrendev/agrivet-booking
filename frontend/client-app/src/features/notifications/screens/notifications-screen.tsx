import React, { useMemo, useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useNavigation, useRoute, type RouteProp } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { BellOff, ChevronRight } from "lucide-react-native";
import { Text } from "@/components/ui/text";
import { ScreenHeader } from "@/components/shared/screen-header";
import type { NotificationItem, NotificationTone } from "@/components/shared/notification-bell";
import { colors } from "@/theme";
import { cn } from "@/lib/utils";
import type { AgentStackParamList, BranchStackParamList } from "@/app/navigation/types";

type NotificationsRoute = RouteProp<
  AgentStackParamList & BranchStackParamList,
  "Notifications"
>;

const toneDotClass: Record<NotificationTone, string> = {
  primary: "bg-primary",
  warning: "bg-warning",
  info: "bg-info",
  danger: "bg-danger",
  muted: "bg-muted-foreground",
};

export function NotificationsScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<any>>();
  const route = useRoute<NotificationsRoute>();
  const { items, role } = route.params;
  const [readIds, setReadIds] = useState<string[]>([]);

  const isRead = (item: NotificationItem) =>
    item.unread === false || readIds.includes(item.id);

  const unreadCount = useMemo(
    () => items.filter((item) => !isRead(item)).length,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [items, readIds]
  );

  const onPressNotification = (item: NotificationItem) => {
    if (!isRead(item)) {
      setReadIds((prev) => (prev.includes(item.id) ? prev : [...prev, item.id]));
    }

    if (role === "agent") {
      if (item.id.startsWith("BK-")) {
        navigation.navigate("BookingDetail", { bookingId: item.id });
      } else {
        navigation.navigate("AgentTabs", { screen: "Bookings" });
      }
      return;
    }

    if (item.id.startsWith("BO-")) {
      navigation.navigate("OrderDetail", { orderId: item.id });
    } else {
      navigation.navigate("BranchTabs", { screen: "Orders" });
    }
  };

  return (
    <SafeAreaView edges={["top", "bottom"]} className="flex-1 bg-background">
      <ScrollView
        className="flex-1"
        contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 24 }}
        showsVerticalScrollIndicator={false}
      >
        <ScreenHeader
          title="Notifications"
          subtitle={unreadCount > 0 ? `${unreadCount} unread notification${unreadCount === 1 ? "" : "s"}` : "You're all caught up"}
          bleedX={20}
          bleedTop={20}
        />

        {items.length === 0 ? (
          <View className="items-center px-6 py-20">
            <View className="mb-4 h-16 w-16 items-center justify-center rounded-full border border-border bg-transparent">
              <BellOff size={28} color={colors.textSecondary} />
            </View>
            <Text variant="h3" weight="semibold">No notifications</Text>
            <Text variant="small" tone="muted" className="mt-2 text-center leading-5">
              When there’s activity on your account, it will appear here.
            </Text>
          </View>
        ) : (
          <View className="mt-1">
            {items.map((item, index) => {
              const itemTone = item.tone ?? "primary";
              const read = isRead(item);
              const isLast = index === items.length - 1;

              return (
                <Pressable
                  key={item.id}
                  onPress={() => onPressNotification(item)}
                  accessibilityRole="button"
                  accessibilityLabel={`Open notification: ${item.title}`}
                  className={cn(
                    "flex-row items-start gap-3 py-4 active:opacity-70",
                    !isLast && "border-b border-border/60"
                  )}
                >
                  <View className="mt-1.5 h-2.5 w-2.5 shrink-0 items-center justify-center">
                    <View
                      className={cn(
                        "h-2.5 w-2.5 rounded-full",
                        read ? "bg-transparent" : toneDotClass[itemTone]
                      )}
                    />
                  </View>

                  <View className="flex-1 pr-2">
                    <View className="flex-row items-start justify-between gap-3">
                      <Text
                        weight={read ? "medium" : "semibold"}
                        className="flex-1 text-[15px] leading-5 text-foreground"
                        numberOfLines={1}
                      >
                        {item.title}
                      </Text>
                      {item.time ? (
                        <Text variant="small" tone="muted" className="mt-0.5 shrink-0 text-[11px]">
                          {item.time}
                        </Text>
                      ) : null}
                    </View>

                    {item.description ? (
                      <Text
                        variant="small"
                        tone="muted"
                        className="mt-1 leading-5"
                        numberOfLines={2}
                      >
                        {item.description}
                      </Text>
                    ) : null}
                  </View>

                  <View className="mt-0.5 h-6 w-6 items-center justify-center">
                    <ChevronRight size={16} color={colors.textSecondary} />
                  </View>
                </Pressable>
              );
            })}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
