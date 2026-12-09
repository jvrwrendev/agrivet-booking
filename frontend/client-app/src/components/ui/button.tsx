import React from "react";
import {
  ActivityIndicator,
  Pressable,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { cn } from "@/lib/utils";
import { colors, radius } from "@/theme";
import { Text } from "./text";

type Variant = "primary" | "secondary" | "outline" | "ghost" | "destructive";
type Size = "sm" | "md" | "lg" | "control";

interface ButtonProps extends Omit<PressableProps, "children" | "style"> {
  label?: string;
  variant?: Variant;
  size?: Size;
  loading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  fullWidth?: boolean;
  className?: string;
  textClassName?: string;
  children?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}

const baseClass =
  "flex-row items-center justify-center gap-2 active:opacity-90";

const variantClass: Record<Variant, string> = {
  primary: "bg-primary active:bg-primary-dark",
  secondary: "border border-border bg-card active:bg-primary-light",
  outline: "border border-primary/30 bg-card active:bg-primary-light",
  ghost: "bg-transparent active:bg-primary-light",
  destructive: "bg-destructive active:opacity-85",
};

const variantTextClass: Record<Variant, string> = {
  primary: "text-primary-foreground",
  secondary: "text-primary",
  outline: "text-primary",
  ghost: "text-primary",
  destructive: "text-destructive-foreground",
};

const variantDisabledClass: Record<Variant, string> = {
  primary: "disabled:bg-secondary",
  secondary: "disabled:bg-secondary",
  outline: "disabled:bg-secondary disabled:border-border",
  ghost: "disabled:bg-secondary",
  destructive: "disabled:bg-secondary",
};

const sizeClass: Record<Size, string> = {
  sm: "h-10 px-4",
  md: "h-12 px-5",
  lg: "h-[52px] px-6",
  control: "h-control px-6",
};

const textSizeClass: Record<Size, string> = {
  sm: "text-sm",
  md: "text-[15px]",
  lg: "text-base",
  control: "text-[15px]",
};

export function Button({
  label,
  variant = "primary",
  size = "md",
  loading,
  leftIcon,
  rightIcon,
  fullWidth,
  className,
  textClassName,
  children,
  disabled,
  style,
  ...rest
}: ButtonProps) {
  const isDisabled = Boolean(disabled);
  const isBusy = Boolean(loading);
  const blocked = isDisabled || isBusy;
  const dimmed = isDisabled && !isBusy;

  return (
    <Pressable
      {...rest}
      disabled={blocked}
      style={[{ borderRadius: radius.control }, style]}
      accessibilityRole="button"
      accessibilityState={{ disabled: blocked, busy: isBusy }}
      className={cn(
        baseClass,
        variantClass[variant],
        dimmed && variantDisabledClass[variant],
        isBusy && "opacity-80",
        sizeClass[size],
        fullWidth && "w-full",
        className
      )}
    >
      {isBusy ? (
        <ActivityIndicator
          color={
            dimmed
              ? colors.textSecondary
              : variant === "primary" || variant === "destructive"
                ? colors.white
                : colors.primary
          }
        />
      ) : (
        <>
          {leftIcon}
          {children ?? (
            <Text
              className={cn(
                textSizeClass[size],
                variantTextClass[variant],
                dimmed && "text-muted-foreground",
                "font-semibold",
                textClassName
              )}
            >
              {label}
            </Text>
          )}
          {rightIcon}
        </>
      )}
    </Pressable>
  );
}
