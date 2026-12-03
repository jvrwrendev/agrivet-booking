import React from "react";
import { useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { cn } from "@/lib/utils";
import { colors, fontFamily } from "@/theme";

type IconComponent = React.ComponentType<{
  size: number;
  color: string;
  strokeWidth?: number;
}>;

interface TabIconProps {
  Icon: IconComponent;
  focused: boolean;
  color: string;
}

export function TabIcon({ Icon, focused, color }: TabIconProps) {
  return (
    <View
      className={cn(
        "h-9 w-12 items-center justify-center rounded-2xl",
        focused ? "bg-primary-light" : "bg-transparent"
      )}
    >
      <Icon size={22} color={color} strokeWidth={focused ? 2.3 : 1.9} />
    </View>
  );
}

export const TAB_BAR_HEIGHT = 64;
export const TAB_BAR_MARGIN = 12;

export function useTabScreenOptions() {
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const bottomInset = Math.max(insets.bottom, 8);
  const floatingBottom = bottomInset > 12 ? bottomInset - 4 : 12;

  return {
    headerShown: false,
    tabBarHideOnKeyboard: true,
    tabBarActiveTintColor: colors.primary,
    tabBarInactiveTintColor: colors.textSecondary,
    tabBarStyle: {
      position: "absolute" as const,
      left: 16,
      right: 16,
      bottom: floatingBottom,
      height: TAB_BAR_HEIGHT,
      paddingTop: 6,
      paddingBottom: 6,
      paddingHorizontal: 8,
      backgroundColor: colors.card,
      borderTopWidth: 0,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 22,
      shadowColor: "#1A2E1A",
      shadowOpacity: 0.06,
      shadowRadius: 12,
      shadowOffset: { width: 0, height: 4 },
      elevation: 3,
    },
    tabBarLabelStyle: {
      fontFamily: fontFamily.semibold,
      fontSize: width < 375 ? 10 : 11,
      fontWeight: "600" as const,
      marginTop: 0,
      marginBottom: 2,
    },
    tabBarItemStyle: {
      paddingVertical: 4,
      borderRadius: 16,
    },
    sceneStyle: {
      paddingBottom: TAB_BAR_HEIGHT + floatingBottom + TAB_BAR_MARGIN,
    },
  };
}
