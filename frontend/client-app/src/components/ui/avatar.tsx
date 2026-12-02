import React from "react";
import { Image, View } from "react-native";
import { cn } from "@/lib/utils";
import { Text } from "./text";

interface AvatarProps {
  name: string;
  size?: "sm" | "md" | "lg" | "xl";
  className?: string;
  textClassName?: string;
  uri?: string;
}

const sizeClass: Record<NonNullable<AvatarProps["size"]>, string> = {
  sm: "h-8 w-8",
  md: "h-10 w-10",
  lg: "h-12 w-12",
  xl: "h-20 w-20",
};

const textSize: Record<NonNullable<AvatarProps["size"]>, string> = {
  sm: "text-xs",
  md: "text-sm",
  lg: "text-base",
  xl: "text-2xl",
};

export function Avatar({
  name,
  size = "md",
  className,
  textClassName,
  uri,
}: AvatarProps) {
  const initials = name
    .split(" ")
    .filter(Boolean)
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  if (uri) {
    return (
      <Image
        source={{ uri }}
        resizeMode="cover"
        accessibilityLabel="Profile photo"
        className={cn("rounded-full bg-secondary", sizeClass[size], className)}
      />
    );
  }

  return (
    <View
      className={cn(
        "items-center justify-center rounded-full bg-primary-light",
        sizeClass[size],
        className
      )}
    >
      <Text
        weight="semibold"
        tone="primary"
        className={cn(textSize[size], textClassName)}
      >
        {initials || "?"}
      </Text>
    </View>
  );
}
