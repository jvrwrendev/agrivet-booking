import React from "react";
import { View } from "react-native";
import { Text } from "@/components/ui/text";
import { Avatar } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";

interface ModuleHeaderProps {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
  /** Horizontal content padding to bleed through so the header aligns with the screen padding. */
  bleedX?: number;
  /** Top content padding to bleed through so the header keeps its original offset. */
  bleedTop?: number;
  /** Keep header text aligned with a centered max-width content column. */
  contentMaxWidth?: number;
  className?: string;
  tone?: "light" | "dark";
  avatarName?: string;
  /** Profile image URL/data URI. Falls back to initials when absent. */
  avatarUri?: string;
}

export function ModuleHeader({
  eyebrow,
  title,
  subtitle,
  action,
  bleedX = 16,
  bleedTop = 16,
  contentMaxWidth,
  className,
  tone = "light",
  avatarName,
  avatarUri,
}: ModuleHeaderProps) {
  const dark = tone === "dark";

  return (
    <View
      className={cn(dark && "rounded-b-[24px] bg-primary-dark", className)}
      style={{
        marginHorizontal: -bleedX,
        marginTop: -bleedTop,
        paddingHorizontal: bleedX,
        paddingTop: dark ? bleedTop + 12 : bleedTop,
        paddingBottom: dark ? 24 : 0,
      }}
    >
      <View
        className="flex-row items-center gap-3"
        style={
          contentMaxWidth
            ? {
                width: "100%",
                maxWidth: contentMaxWidth,
                alignSelf: "center",
              }
            : undefined
        }
      >
        {avatarName ? (
          <Avatar
            name={avatarName}
            uri={avatarUri}
            size="md"
            className={dark ? "border border-white/20 bg-card/15" : undefined}
            textClassName={dark ? "text-white" : undefined}
          />
        ) : null}
        <View className="min-w-0 flex-1">
          {eyebrow ? (
            <Text
              variant="small"
              weight="medium"
              className={dark ? "text-white/75" : "text-muted-foreground"}
              numberOfLines={1}
            >
              {eyebrow}
            </Text>
          ) : null}
          <Text
            variant="h1"
            weight="semibold"
            className={dark ? "mt-0.5 text-white" : undefined}
            numberOfLines={1}
          >
            {title}
          </Text>
          {subtitle ? (
            <Text
              variant="small"
              className={cn(
                "mt-1",
                dark ? "text-white/75" : "text-muted-foreground"
              )}
              numberOfLines={2}
            >
              {subtitle}
            </Text>
          ) : null}
        </View>
        {action ? <View className="shrink-0">{action}</View> : null}
      </View>
    </View>
  );
}
