import { radius } from "@/theme";
import React from "react";
import { Pressable, ScrollView, View } from "react-native";
import { cn } from "@/lib/utils";
import { Text } from "@/components/ui/text";

interface CategoryChipsProps {
  categories: string[];
  value: string;
  onChange: (value: string) => void;
  className?: string;
}

export function CategoryChips({
  categories,
  value,
  onChange,
  className,
}: CategoryChipsProps) {
  const options = ["all", ...categories];

  return (
    <View className={cn(className)}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: 8, paddingRight: 4 }}
        keyboardShouldPersistTaps="handled"
      >
        {options.map((opt) => {
          const active = opt === value;
          const label = opt === "all" ? "All" : opt;
          return (
            <Pressable
              key={opt}
              onPress={() => onChange(opt)}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              accessibilityLabel={`Filter by ${label}`}
              style={{ borderRadius: radius.control }}
              className={cn(
                "min-h-[36px] justify-center border px-4 py-2",
                active
                  ? "border-primary bg-primary"
                  : "border-border bg-card"
              )}
            >
              <Text
                variant="small"
                weight={active ? "semibold" : "medium"}
                className={active ? "text-white" : "text-foreground"}
              >
                {label}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}
