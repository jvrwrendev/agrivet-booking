import React from "react";
import { Pressable, View } from "react-native";
import { Card } from "@/components/ui/card";
import { Text } from "@/components/ui/text";

type Tone = "default" | "primary" | "success" | "warning" | "info" | "danger";

interface StatCardProps {
  label: string;
  value: number | string;
  hint?: string;
  tone?: Tone;
  icon?: React.ReactNode;
  className?: string;
  onPress?: () => void;
}

const chipToneClass: Record<Tone, string> = {
  default: "bg-secondary",
  primary: "bg-primary-light",
  success: "bg-primary-light",
  warning: "bg-warning/10",
  info: "bg-info/10",
  danger: "bg-danger/10",
};

export function StatCard({
  label,
  value,
  hint: _hint,
  tone = "default",
  icon,
  className,
  onPress,
}: StatCardProps) {
  const content = (
    <View className="flex-row items-center gap-3">
      {icon ? (
        <View
          className={`h-10 w-10 shrink-0 items-center justify-center rounded-lg ${chipToneClass[tone]}`}
        >
          {icon}
        </View>
      ) : null}
      <View className="flex-1">
        <Text
          variant="small"
          tone="muted"
          className="text-[10px] font-medium uppercase tracking-wide"
          numberOfLines={1}
        >
          {label}
        </Text>
        <Text variant="h3" weight="bold" className="leading-6">
          {value}
        </Text>
      </View>
      <View className="h-8 w-1 rounded-full bg-primary" />
    </View>
  );

  if (!onPress) {
    return (
      <View className={`flex-1 ${className ?? ""}`}>
        <Card className="h-[70px] border border-border bg-white p-3 shadow-none">
          {content}
        </Card>
      </View>
    );
  }

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Open ${label}`}
      className={`flex-1 active:opacity-75 ${className ?? ""}`}
    >
      <View className="h-[70px]">
        <Card className="h-full border border-border bg-white p-3 shadow-none">
          {content}
        </Card>
      </View>
    </Pressable>
  );
}
