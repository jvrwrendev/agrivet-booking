import { colors, radius } from "@/theme";
import React from "react";
import { Pressable, View } from "react-native";
import { Search, SlidersHorizontal } from "lucide-react-native";
import { cn } from "@/lib/utils";
import { Input } from "@/components/ui/input";

interface ProductSearchBarProps {
  value: string;
  onChangeText: (value: string) => void;
  placeholder?: string;
  onFilterPress?: () => void;
  filterActive?: boolean;
  className?: string;
}

export function ProductSearchBar({
  value,
  onChangeText,
  placeholder = "Search products",
  onFilterPress,
  filterActive = false,
  className,
}: ProductSearchBarProps) {
  return (
    <View className={cn("flex-row items-center gap-2", className)}>
      <Input
        size="control"
        containerClassName="flex-1"
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        autoCapitalize="none"
        autoCorrect={false}
        returnKeyType="search"
        leftIcon={<Search size={18} color={colors.textSecondary} />}
      />
      {onFilterPress ? (
        <Pressable
          onPress={onFilterPress}
          accessibilityRole="button"
          accessibilityLabel={filterActive ? "Filters active" : "Open filters"}
          style={{ borderRadius: radius.control }}
          className={cn(
            "h-control w-[52px] items-center justify-center border",
            filterActive ? "border-primary bg-primary-light" : "border-border bg-card"
          )}
        >
          <SlidersHorizontal
            size={18}
            color={filterActive ? colors.primary : colors.textSecondary}
          />
          {filterActive ? (
            <View className="absolute right-2 top-2 h-2 w-2 rounded-full bg-primary" />
          ) : null}
        </Pressable>
      ) : null}
    </View>
  );
}
