import React, { useEffect } from "react";
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Animated, {
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import type { BottomTabBarProps } from "@react-navigation/bottom-tabs";
import type { LucideIcon } from "lucide-react-native";
import { colors, fontFamily } from "@/theme";
import { useOrderBadgeCount } from "@/hooks/use-order-badge-count";

export type TabNavItem = {
  name: string;
  label: string;
  Icon: LucideIcon;
};

type CustomTabBarProps = BottomTabBarProps & {
  items: readonly TabNavItem[];
};

export const TAB_BAR_HEIGHT = 68;
export const TAB_BAR_MARGIN = 12;

export function useTabBarSceneStyle() {
  const insets = useSafeAreaInsets();
  const bottomInset = Math.max(insets.bottom, 8);
  const floatingBottom = bottomInset > 12 ? bottomInset - 4 : 12;
  return {
    paddingBottom: TAB_BAR_HEIGHT + floatingBottom + TAB_BAR_MARGIN,
  };
}

function TabButton({
  label,
  Icon,
  focused,
  onPress,
  onLongPress,
  accessibilityLabel,
  compact,
  badgeCount = 0,
}: {
  label: string;
  Icon: LucideIcon;
  focused: boolean;
  onPress: () => void;
  onLongPress: () => void;
  accessibilityLabel: string;
  compact: boolean;
  badgeCount?: number;
}) {
  const progress = useSharedValue(focused ? 1 : 0);

  useEffect(() => {
    progress.value = withTiming(focused ? 1 : 0, { duration: 220 });
  }, [focused, progress]);

  const containerStyle = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(
      progress.value,
      [0, 1],
      ["transparent", colors.primary]
    ),
    paddingHorizontal: 12 + progress.value * 4,
  }));

  const labelStyle = useAnimatedStyle(() => ({
    opacity: progress.value,
    maxWidth: progress.value * 120,
    marginLeft: progress.value * 8,
    transform: [{ translateX: (1 - progress.value) * -4 }],
  }));

  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityState={{ selected: focused }}
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      onLongPress={onLongPress}
      style={styles.pressable}
      hitSlop={4}
    >
      <Animated.View style={[styles.tabItem, containerStyle]}>
        <Icon
          size={compact ? 21 : 22}
          color={focused ? colors.card : colors.textSecondary}
          strokeWidth={focused ? 2.3 : 2}
        />
        <Animated.View style={[styles.labelWrap, labelStyle]}>
          <Text
            numberOfLines={1}
            style={[
              styles.label,
              compact && styles.labelCompact,
              { color: colors.card },
            ]}
          >
            {label}
          </Text>
        </Animated.View>
      </Animated.View>
      {badgeCount > 0 ? (
        <View style={styles.badge}>
          <Text style={styles.badgeText}>
            {badgeCount > 99 ? "99+" : badgeCount}
          </Text>
        </View>
      ) : null}
    </Pressable>
  );
}

export function CustomTabBar({ state, descriptors, navigation, items }: CustomTabBarProps) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const compact = width < 380;
  const { bookings, branchOrders } = useOrderBadgeCount();
  const bottomInset = Math.max(insets.bottom, 8);
  const floatingBottom = bottomInset > 12 ? bottomInset - 4 : 12;

  return (
    <View
      style={[
        styles.container,
        {
          left: 16,
          right: 16,
          bottom: floatingBottom,
          height: TAB_BAR_HEIGHT,
        },
      ]}
    >
      <View style={styles.bar}>
        {state.routes.map((route, index) => {
          const focused = state.index === index;
          const item = items.find((i) => i.name === route.name);
          const descriptor = descriptors[route.key];
          const options = descriptor?.options;
          const label =
            item?.label ??
            (typeof options?.tabBarLabel === "string"
              ? options.tabBarLabel
              : typeof options?.title === "string"
                ? options.title
                : route.name);
          const Icon = item?.Icon;
          if (!Icon) return null;

          const onPress = () => {
            const event = navigation.emit({
              type: "tabPress",
              target: route.key,
              canPreventDefault: true,
            });
            if (!focused && !event.defaultPrevented) {
              navigation.navigate(route.name, route.params);
            }
          };

          const onLongPress = () => {
            navigation.emit({ type: "tabLongPress", target: route.key });
          };

          return (
            <TabButton
              key={route.key}
              label={label}
              Icon={Icon}
              focused={focused}
              onPress={onPress}
              onLongPress={onLongPress}
              accessibilityLabel={options?.tabBarAccessibilityLabel ?? `${label} tab`}
              compact={compact}
              badgeCount={
                route.name === "Bookings"
                  ? bookings
                  : route.name === "Orders"
                    ? branchOrders
                    : 0
              }
            />
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: "absolute",
  },
  bar: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: colors.card,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 8,
  },
  pressable: {
    flexShrink: 1,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 44,
    minWidth: 44,
  },
  badge: {
    position: "absolute",
    top: -2,
    right: -2,
    minWidth: 18,
    height: 18,
    borderRadius: 999,
    paddingHorizontal: 4,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.primary,
    borderWidth: 1.5,
    borderColor: colors.card,
  },
  badgeText: {
    color: colors.card,
    fontFamily: fontFamily.semibold,
    fontSize: 10,
    lineHeight: 12,
  },
  tabItem: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    height: 48,
    borderRadius: 999,
    overflow: "hidden",
  },
  labelWrap: {
    overflow: "hidden",
  },
  label: {
    fontFamily: fontFamily.semibold,
    fontSize: 13,
    fontWeight: "600",
  },
  labelCompact: {
    fontSize: 12,
  },
});
