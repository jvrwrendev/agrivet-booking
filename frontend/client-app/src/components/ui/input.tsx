import React, { useState } from "react";
import {
  TextInput,
  View,
  type TextInputInstance,
  type TextInputProps,
  type TextStyle,
} from "react-native";
import { cn } from "@/lib/utils";
import { colors, fontFamily, radius } from "@/theme";
import { Text } from "./text";

interface InputProps extends TextInputProps {
  label?: string;
  labelAction?: React.ReactNode;
  hint?: string;
  error?: string;
  size?: "sm" | "md" | "control";
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  containerClassName?: string;
  inputClassName?: string;
  inputRef?: React.Ref<TextInputInstance>;
}

const sizeClass: Record<NonNullable<InputProps["size"]>, string> = {
  sm: "h-10",
  md: "h-12",
  control: "h-control",
};

const sizeFontSize: Record<NonNullable<InputProps["size"]>, number> = {
  sm: 13,
  md: 14,
  control: 15,
};

export function Input({
  label,
  labelAction,
  hint,
  error,
  size = "md",
  leftIcon,
  rightIcon,
  containerClassName,
  inputClassName,
  inputRef,
  multiline,
  style,
  ...rest
}: InputProps) {
  const [focused, setFocused] = useState(false);

  return (
    <View className={cn("w-full", containerClassName)}>
      {label && (
        <View className="mb-2 flex-row items-center justify-between">
          <Text variant="label" weight="medium">
            {label}
          </Text>
          {labelAction}
        </View>
      )}
      <View
        style={{ borderRadius: radius.control }}
        className={cn(
          "flex-row items-center border bg-card px-3.5",
          error
            ? "border-danger"
            : focused
              ? "border-field-focus"
              : "border-field hover:border-field-hover",
          multiline ? "min-h-24 py-2" : sizeClass[size],
          rest.editable === false && "bg-secondary opacity-70"
        )}
      >
        {leftIcon && <View className="mr-2.5">{leftIcon}</View>}
        <TextInput
          {...rest}
          ref={inputRef}
          multiline={multiline}
          onFocus={(event) => {
            setFocused(true);
            rest.onFocus?.(event);
          }}
          onBlur={(event) => {
            setFocused(false);
            rest.onBlur?.(event);
          }}
          accessibilityState={{ disabled: rest.editable === false }}
          placeholderTextColor={colors.textSecondary}
          selectionColor={colors.primary}
          style={[
            {
              flex: 1,
              fontFamily: fontFamily.regular,
              fontSize: sizeFontSize[size],
              color: colors.text,
              paddingVertical: multiline ? 4 : 0,
            },
            style as TextStyle,
          ]}
          className={cn(inputClassName)}
        />
        {rightIcon && <View className="ml-2.5">{rightIcon}</View>}
      </View>
      {error ? (
        <Text variant="small" tone="danger" className="mt-1.5">
          {error}
        </Text>
      ) : hint ? (
        <Text variant="small" tone="muted" className="mt-1.5">
          {hint}
        </Text>
      ) : null}
    </View>
  );
}
