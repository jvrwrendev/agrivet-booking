import React from "react";
import { useWindowDimensions, View } from "react-native";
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
        "h-8 w-14 items-center justify-center rounded-full",
        focused && "bg-primary-light"
      )}
    >
      <Icon size={21} color={color} strokeWidth={focused ? 2.4 : 2} />
    </View>
  );
}

export const tabScreenOptions = {
  headerShown: false,
  tabBarActiveTintColor: colors.primary,
  tabBarInactiveTintColor: colors.textSecondary,
  tabBarStyle: {
    backgroundColor: colors.card,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    height: 72,
    paddingTop: 8,
    paddingBottom: 10,
    shadowOpacity: 0,
    elevation: 0,
  },
  tabBarLabelStyle: {
    fontFamily: fontFamily.semibold,
    fontSize: 11,
    fontWeight: "600" as const,
    marginTop: 2,
  },
  tabBarItemStyle: {
    paddingHorizontal: 2,
  },
};

export function useTabScreenOptions() {
  const { width } = useWindowDimensions();

  return {
    ...tabScreenOptions,
    tabBarLabelStyle: {
      ...tabScreenOptions.tabBarLabelStyle,
      fontSize: width < 375 ? 9 : 11,
    },
  };
}
