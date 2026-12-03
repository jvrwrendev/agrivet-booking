import React from "react";
import { Pressable, View } from "react-native";
import { ArrowLeft } from "lucide-react-native";
import { useNavigation } from "@react-navigation/native";
import { Text } from "@/components/ui/text";
import { colors } from "@/theme";
import { cn } from "@/lib/utils";

interface ScreenHeaderProps {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
  className?: string;
  bleedX?: number;
  bleedTop?: number;
  transparent?: boolean;
}

export function ScreenHeader({
  title,
  subtitle,
  action,
  className,
  bleedX = 16,
  bleedTop = 16,
  transparent = true,
}: ScreenHeaderProps) {
  const navigation = useNavigation();

  return (
    <View
      className={cn(
        "mb-6 flex-row items-center gap-3 px-4 py-4",
        transparent
          ? "border-b border-transparent bg-transparent"
          : "border-b border-border bg-card",
        className
      )}
      style={{ marginHorizontal: -bleedX, marginTop: -bleedTop }}
    >
      <Pressable
        onPress={() => navigation.goBack()}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel="Go back"
        className={cn(
          "h-12 w-12 shrink-0 items-center justify-center rounded-full border border-border active:bg-primary-light",
          transparent ? "bg-transparent" : "bg-card"
        )}
      >
        <ArrowLeft size={20} color={colors.text} />
      </Pressable>
      <View className="min-w-0 flex-1">
        <Text variant="h3" weight="semibold" numberOfLines={1}>
          {title}
        </Text>
        {subtitle ? (
          <Text
            variant="small"
            tone="muted"
            className="mt-0.5"
            numberOfLines={1}
          >
            {subtitle}
          </Text>
        ) : null}
      </View>
      {action}
    </View>
  );
}
