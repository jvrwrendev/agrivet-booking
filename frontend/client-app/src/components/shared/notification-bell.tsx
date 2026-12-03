import React, { useMemo } from "react";
import { Pressable, View } from "react-native";
import { Bell } from "lucide-react-native";
import { Text } from "@/components/ui/text";
import { colors } from "@/theme";
import { cn } from "@/lib/utils";

export type NotificationTone =
  | "primary"
  | "warning"
  | "info"
  | "danger"
  | "muted";

export interface NotificationItem {
  id: string;
  title: string;
  description?: string;
  time?: string;
  tone?: NotificationTone;
  unread?: boolean;
}

interface NotificationBellProps {
  items: NotificationItem[];
  className?: string;
  onPress: () => void;
  tone?: "light" | "dark";
}

export function NotificationBell({
  items,
  className,
  onPress,
  tone = "light",
}: NotificationBellProps) {
  const dark = tone === "dark";

  const unreadCount = useMemo(
    () => items.filter((item) => item.unread !== false).length,
    [items]
  );

  const badgeLabel = unreadCount > 9 ? "9+" : String(unreadCount);

  return (
    <Pressable
      onPress={onPress}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={`Notifications, ${unreadCount} unread`}
      className={cn(
        "relative h-12 w-12 items-center justify-center rounded-full border active:opacity-70",
        dark ? "border-white/20 bg-card/10" : "border-border bg-card",
        className
      )}
    >
      <Bell size={20} color={dark ? colors.white : colors.text} />
      {unreadCount > 0 ? (
        <View
          className={cn(
            "absolute -right-0.5 -top-0.5 min-w-[18px] items-center rounded-full border-2 bg-destructive px-[3px]",
            dark ? "border-primary-dark" : "border-card"
          )}
        >
          <Text
            variant="small"
            weight="bold"
            className="text-[9px] leading-[14px] text-white"
          >
            {badgeLabel}
          </Text>
        </View>
      ) : null}
    </Pressable>
  );
}
