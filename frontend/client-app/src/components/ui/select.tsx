import React from "react";
import { Pressable, ScrollView, View } from "react-native";
import { cn } from "@/lib/utils";
import { radius } from "@/theme";
import { Text } from "./text";

interface ChipOption<T extends string = string> {
  label: string;
  value: T;
}

interface ChipGroupProps<T extends string = string> {
  options: ChipOption<T>[];
  value?: T;
  onChange?: (value: T) => void;
  className?: string;
}

export function ChipGroup<T extends string = string>({
  options,
  value,
  onChange,
  className,
}: ChipGroupProps<T>) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={{ gap: 8, paddingRight: 8 }}
      className={className}
    >
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <Pressable
            key={opt.value}
            onPress={() => onChange?.(opt.value)}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            style={{ borderRadius: radius.control }}
            className={cn(
              "h-10 flex-row items-center justify-center border px-4",
              active
                ? "border-primary bg-primary"
                : "border-border bg-card active:bg-primary-light"
            )}
          >
            <Text
              variant="small"
              weight="medium"
              className={cn(active ? "text-white" : "text-foreground")}
            >
              {opt.label}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

interface SelectProps<T extends string = string> {
  label?: string;
  options: ChipOption<T>[];
  value?: T;
  onChange?: (value: T) => void;
  placeholder?: string;
  className?: string;
  error?: string;
}

export function Select<T extends string = string>({
  label,
  options,
  value,
  onChange,
  placeholder = "Select option",
  className,
  error,
}: SelectProps<T>) {
  return (
    <View className={className}>
      {label && (
        <Text variant="label" weight="medium" className="mb-2">
          {label}
        </Text>
      )}
      <View
        style={{ borderRadius: radius.control }}
        className={cn(
          "min-h-12 justify-center border bg-card px-3.5 py-1.5",
          error
            ? "border-danger"
            : "border-field hover:border-field-hover focus-within:border-field-focus"
        )}
      >
        <ChipGroup options={options} value={value} onChange={onChange} />
        {!value && (
          <Text variant="small" tone="muted" className="mt-1">
            {placeholder}
          </Text>
        )}
      </View>
      {error && (
        <Text variant="small" tone="danger" className="mt-1.5">
          {error}
        </Text>
      )}
    </View>
  );
}
