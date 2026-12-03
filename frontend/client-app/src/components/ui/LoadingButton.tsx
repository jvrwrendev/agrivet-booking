import React from "react";
import { Button } from "./button";

type ButtonProps = React.ComponentProps<typeof Button>;

interface LoadingButtonProps extends ButtonProps {
  loadingLabel?: string;
}

export function LoadingButton({
  loading,
  loadingLabel,
  label,
  disabled,
  onPress,
  ...rest
}: LoadingButtonProps) {
  const isLoading = Boolean(loading);
  return (
    <Button
      {...rest}
      label={isLoading && loadingLabel ? loadingLabel : label}
      loading={isLoading}
      disabled={disabled || isLoading}
      onPress={(e) => {
        if (isLoading || disabled) return;
        onPress?.(e);
      }}
    />
  );
}
