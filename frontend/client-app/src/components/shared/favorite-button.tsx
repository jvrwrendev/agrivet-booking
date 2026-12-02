import { colors } from "@/theme";
import React from "react";
import { Pressable } from "react-native";
import { Heart } from "lucide-react-native";
import { cn } from "@/lib/utils";
import { useFavorites } from "@/hooks/use-favorites";

interface FavoriteButtonProps {
  productId: string;
  size?: number;
  className?: string;
}

export function FavoriteButton({
  productId,
  size = 16,
  className,
}: FavoriteButtonProps) {
  const { isFavorite, toggleFavorite } = useFavorites();
  const active = isFavorite(productId);

  return (
    <Pressable
      onPress={() => toggleFavorite(productId)}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={active ? "Remove from favorites" : "Add to favorites"}
      accessibilityState={{ selected: active }}
      className={cn(
        "h-9 w-9 items-center justify-center rounded-full border active:scale-90",
        active ? "border-danger/15 bg-danger/10" : "border-border bg-card",
        className
      )}
    >
      <Heart
        size={size}
        color={active ? colors.error : colors.textSecondary}
        fill={active ? colors.error : "none"}
        strokeWidth={2}
      />
    </Pressable>
  );
}
