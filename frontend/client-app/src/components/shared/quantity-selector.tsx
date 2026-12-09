import React from "react";
import { Pressable, View } from "react-native";
import { Plus, Minus } from "lucide-react-native";
import { Text } from "@/components/ui/text";
import { colors, radius } from "@/theme";
import { cn } from "@/lib/utils";

interface QuantitySelectorProps {
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  disabled?: boolean;
  className?: string;
}

export function QuantitySelector({
  value,
  onChange,
  min = 0,
  max,
  disabled,
  className,
}: QuantitySelectorProps) {
  const dec = () => {
    if (disabled) return;
    onChange(Math.max(min, value - 1));
  };
  const inc = () => {
    if (disabled) return;
    const next = value + 1;
    if (max !== undefined && next > max) return;
    onChange(next);
  };

  const atMin = value <= min;
  const atMax = max !== undefined && value >= max;

  return (
    <View
      style={{ borderRadius: radius.control }}
      className={cn(
        "flex-row items-center overflow-hidden border border-primary/20 bg-primary-light",
        disabled && "opacity-50",
        className
      )}
    >
      <Pressable
        onPress={dec}
        disabled={disabled || atMin}
        hitSlop={4}
        accessibilityRole="button"
        accessibilityLabel="Decrease quantity"
        className="h-11 w-11 items-center justify-center active:bg-white/60"
      >
        <Minus
          size={17}
          color={atMin ? colors.textSecondary : colors.primary}
        />
      </Pressable>
      <View className="h-11 min-w-9 flex-1 items-center justify-center">
        <Text weight="semibold" tone="primary" className="tabular-nums">
          {value}
        </Text>
      </View>
      <Pressable
        onPress={inc}
        disabled={disabled || atMax}
        hitSlop={4}
        accessibilityRole="button"
        accessibilityLabel="Increase quantity"
        className="h-11 w-11 items-center justify-center active:bg-white/60"
      >
        <Plus
          size={17}
          color={atMax || disabled ? colors.textSecondary : colors.primary}
        />
      </Pressable>
    </View>
  );
}
