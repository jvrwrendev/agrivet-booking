import React, { useMemo, useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useNavigation, useRoute, type RouteProp } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { BellOff, ChevronRight } from "lucide-react-native";

import { Text } from "@/components/ui/text";
import { ScreenHeader } from "@/components/shared/screen-header";
import { LoadingState } from "@/components/shared/loading-state";
import { ErrorState } from "@/components/shared/error-state";
import type { NotificationTone } from "@/components/shared/notification-bell";
import { useNotifications, type AppNotification } from "@/hooks/use-notifications";
import { colors, radius } from "@/theme";
import { cn } from "@/lib/utils";
import type {
  AgentStackParamList,
  BranchStackParamList,
} from "@/app/navigation/types";

type NotificationsRoute = RouteProp<
  AgentStackParamList & BranchStackParamList,
  "Notifications"
>;

type TabKey = "all" | "unread" | "read";

const TABS: { key: TabKey; label: string }[] = [
  { key: "all", label: "All" },
  { key: "unread", label: "Unread" },
  { key: "read", label: "Read" },
];

const toneDotClass: Record<NotificationTone, string> = {
  primary: "bg-primary",
  warning: "bg-warning",
  info: "bg-info",
  danger: "bg-danger",
  muted: "bg-muted-foreground",
};

function hrefId(href: string | null | undefined, segment: string): string | null {
  if (!href) return null;
  const match = href.match(new RegExp(`/${segment}/([^/?#]+)`));
  return match?.[1] ?? null;
}

export function NotificationsScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<any>>();
  const route = useRoute<NotificationsRoute>();
  const { role } = route.params;
  const {
    items,
    unreadCount,
    loading,
    error,
    refresh,
    markRead,
    markAllRead,
  } = useNotifications();
  const [tab, setTab] = useState<TabKey>("all");

  const counts = useMemo(
    () => ({
      all: items.length,
      unread: items.filter((item) => item.unread).length,
      read: items.filter((item) => !item.unread).length,
    }),
    [items],
  );

  const visible = useMemo(() => {
    if (tab === "unread") return items.filter((item) => item.unread);
    if (tab === "read") return items.filter((item) => !item.unread);
    return items;
  }, [items, tab]);

  const openNotification = (item: AppNotification) => {
    if (item.unread) void markRead(item.id);

    if (role === "agent") {
      const bookingId = hrefId(item.href, "bookings");
      if (bookingId) {
        navigation.navigate("BookingDetail", { bookingId });
      } else {
        navigation.navigate("AgentTabs", { screen: "Bookings" });
      }
      return;
    }

    const orderId = hrefId(item.href, "branch-orders");
    if (orderId) {
      navigation.navigate("OrderDetail", { orderId });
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
          subtitle={
            unreadCount > 0
              ? `${unreadCount} unread notification${unreadCount === 1 ? "" : "s"}`
              : "You're all caught up"
          }
          bleedX={20}
          bleedTop={20}
          action={
            unreadCount > 0 ? (
              <Pressable
                onPress={() => void markAllRead()}
                accessibilityRole="button"
                accessibilityLabel="Mark all notifications as read"
                style={{ borderRadius: radius.control }}
                className="bg-primary-light px-3 py-2 active:opacity-70"
              >
                <Text variant="small" weight="semibold" tone="primary">
                  Mark all read
                </Text>
              </Pressable>
            ) : undefined
          }
        />

        <View
          style={{ borderRadius: radius.control }}
          className="mb-4 flex-row bg-secondary/60 p-1"
        >
          {TABS.map((option) => {
            const active = tab === option.key;
            return (
              <Pressable
                key={option.key}
                onPress={() => setTab(option.key)}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
                style={{ borderRadius: radius.control }}
                className={cn(
                  "flex-1 items-center justify-center py-2",
                  active && "border border-border bg-card",
                )}
              >
                <Text
                  variant="small"
                  weight={active ? "semibold" : "medium"}
                  tone={active ? "primary" : "muted"}
                >
                  {option.label} ({counts[option.key]})
                </Text>
              </Pressable>
            );
          })}
        </View>

        {loading ? (
          <LoadingState label="Loading notifications..." />
        ) : error && items.length === 0 ? (
          <ErrorState
            description={error}
            onRetry={() => void refresh()}
          />
        ) : visible.length === 0 ? (
          <View className="items-center px-6 py-20">
            <View className="mb-4 h-16 w-16 items-center justify-center rounded-full border border-border bg-transparent">
              <BellOff size={28} color={colors.textSecondary} />
            </View>
            <Text variant="h3" weight="semibold">
              {tab === "unread"
                ? "No unread notifications"
                : tab === "read"
                  ? "No read notifications"
                  : "No notifications"}
            </Text>
            <Text variant="small" tone="muted" className="mt-2 text-center leading-5">
              When there’s activity on your account, it will appear here.
            </Text>
          </View>
        ) : (
          <View className="mt-1">
            {visible.map((item, index) => {
              const itemTone = item.tone ?? "primary";
              const read = !item.unread;
              const isLast = index === visible.length - 1;

              return (
                <Pressable
                  key={item.id}
                  onPress={() => openNotification(item)}
                  accessibilityRole="button"
                  accessibilityLabel={`Open notification: ${item.title}`}
                  className={cn(
                    "flex-row items-start gap-3 py-4 active:opacity-70",
                    !isLast && "border-b border-border/60",
                  )}
                >
                  <View className="mt-1.5 h-2.5 w-2.5 shrink-0 items-center justify-center">
                    <View
                      className={cn(
                        "h-2.5 w-2.5 rounded-full",
                        read ? "bg-transparent" : toneDotClass[itemTone],
                      )}
                    />
                  </View>

                  <View className="flex-1 pr-2">
                    <View className="flex-row items-start justify-between gap-3">
                      <Text
                        weight={read ? "medium" : "semibold"}
                        className={cn(
                          "flex-1 text-[15px] leading-5",
                          read ? "text-muted-foreground" : "text-foreground",
                        )}
                        numberOfLines={1}
                      >
                        {item.title}
                      </Text>
                      {item.time ? (
                        <Text
                          variant="small"
                          tone="muted"
                          className="mt-0.5 shrink-0 text-[11px]"
                        >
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

                    <Text variant="small" tone="muted" className="mt-1 text-[11px]">
                      {read ? "Read" : "Unread"}
                    </Text>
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
