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
  hint,
  tone = "default",
  icon,
  className,
  onPress,
}: StatCardProps) {
  const content = (
    <>
      <View className="flex-row items-start justify-between gap-2">
        <Text
          variant="small"
          tone="muted"
          className="flex-1"
          numberOfLines={1}
        >
          {label}
        </Text>
        {icon ? (
          <View
            className={`h-7 w-7 shrink-0 items-center justify-center rounded-lg ${chipToneClass[tone]}`}
          >
            {icon}
          </View>
        ) : null}
      </View>
      <Text variant="h3" weight="bold" className="mt-1">
        {value}
      </Text>
      {hint ? (
        <Text variant="small" tone="muted" className="mt-0.5">
          {hint}
        </Text>
      ) : null}
    </>
  );

  if (!onPress) {
    return (
      <Card className={`flex-1 p-3 ${className ?? ""}`}>{content}</Card>
    );
  }

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Open ${label}`}
      className={`flex-1 active:opacity-80 ${className ?? ""}`}
    >
      <Card className="h-full p-3">{content}</Card>
    </Pressable>
  );
}
