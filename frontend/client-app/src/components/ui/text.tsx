import React from "react";
import { Text as RNText, type TextProps as RNTextProps } from "react-native";
import { cn } from "@/lib/utils";
import { fontFamily } from "@/theme";

type Variant =
  | "display"
  | "h1"
  | "h2"
  | "h3"
  | "title"
  | "subtitle"
  | "body"
  | "small"
  | "muted"
  | "label";

type Tone =
  "default" | "primary" | "success" | "warning" | "info" | "danger" | "muted";

interface TextProps extends RNTextProps {
  variant?: Variant;
  tone?: Tone;
  weight?: "regular" | "medium" | "semibold" | "bold";
  className?: string;
}

const variantClass: Record<Variant, string> = {
  display: "text-3xl leading-10",
  h1: "text-2xl leading-8",
  h2: "text-[22px] leading-7",
  h3: "text-lg leading-6",
  title: "text-base leading-6",
  subtitle: "text-[15px] leading-6",
  body: "text-sm leading-5",
  small: "text-xs leading-4",
  muted: "text-[13px] leading-5",
  label: "text-[13px] leading-5",
};

const weightClass = {
  regular: "font-normal",
  medium: "font-medium",
  semibold: "font-semibold",
  bold: "font-bold",
} as const;

const toneClass: Record<Tone, string> = {
  default: "text-foreground",
  primary: "text-primary",
  success: "text-success",
  warning: "text-warning",
  info: "text-info",
  danger: "text-danger",
  muted: "text-muted-foreground",
};

export function Text({
  variant = "body",
  tone = "default",
  weight,
  className,
  style,
  ...props
}: TextProps) {
  const finalWeight =
    weight ??
    (["display", "h1", "h2", "h3", "title"].includes(variant)
      ? "semibold"
      : "regular");

  return (
    <RNText
      {...props}
      className={cn(
        variantClass[variant],
        weightClass[finalWeight],
        toneClass[tone],
        className
      )}
      style={[{ fontFamily: fontFamily[finalWeight] }, style]}
    />
  );
}
