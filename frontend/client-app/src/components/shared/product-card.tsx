import { colors } from "@/theme";
import React from "react";
import { Pressable, View } from "react-native";
import { Check, Plus } from "lucide-react-native";
import { cn, formatCurrency } from "@/lib/utils";
import type { Product } from "@/types/product";
import { Text } from "@/components/ui/text";
import { ProductImage } from "@/components/shared/product-image";
import { FavoriteButton } from "@/components/shared/favorite-button";

interface ProductCardProps {
  product: Product;
  inCart?: number;
  onIncrement?: () => void;
  onDecrement?: () => void;
  onInfo?: () => void;
  onPress?: () => void;
  showFavorite?: boolean;
  hideQuantityControls?: boolean;
  /** Catalog mode: no selection control, whole card opens details. */
  catalogMode?: boolean;
  className?: string;
}

export function ProductCard({
  product,
  inCart = 0,
  onIncrement,
  onInfo,
  onPress,
  showFavorite = true,
  hideQuantityControls = false,
  catalogMode = false,
  className,
}: ProductCardProps) {
  const outOfStock = product.stockQuantity <= 0;
  const lowStock = !outOfStock && product.stockQuantity <= 5;
  const selected = inCart > 0;
  const showSelectionControl = hideQuantityControls && !catalogMode;

  const stockLabel = outOfStock
    ? "Out of stock"
    : `${product.stockQuantity} in stock`;

  const handleSelect = () => {
    if (outOfStock) return;
    onIncrement?.();
  };

  const handlePress = onPress ?? onInfo ?? (() => {});

  return (
    <View
      className={cn(
        "flex-1 overflow-hidden rounded-2xl border bg-card",
        selected && showSelectionControl ? "border-primary/40" : "border-border/80",
        className
      )}
    >
      <Pressable
        onPress={handlePress}
        accessibilityRole="button"
        accessibilityLabel={`View ${product.name}`}
        className="active:opacity-95"
      >
        <View className="relative bg-secondary/50">
          <ProductImage
            source={product.image}
            className="w-full"
            style={{ aspectRatio: 1 }}
            iconSize={30}
          />

          {showFavorite ? (
            <View className="absolute right-2 top-2">
              <FavoriteButton productId={product.id} />
            </View>
          ) : null}

          {showSelectionControl ? (
            <Pressable
              onPress={handleSelect}
              disabled={outOfStock}
              hitSlop={6}
              accessibilityRole="button"
              accessibilityLabel={
                selected ? `Deselect ${product.name}` : `Select ${product.name}`
              }
              className={cn(
                "absolute bottom-2 right-2 h-9 w-9 items-center justify-center rounded-full border",
                selected
                  ? "border-primary bg-primary"
                  : outOfStock
                    ? "border-border bg-card/80"
                    : "border-border bg-card"
              )}
              style={!outOfStock && !selected ? { shadowOpacity: 0 } : undefined}
            >
              {selected ? (
                <Check size={18} color={colors.white} strokeWidth={2.6} />
              ) : (
                <Plus
                  size={18}
                  color={outOfStock ? colors.textSecondary : colors.primary}
                  strokeWidth={2.4}
                />
              )}
            </Pressable>
          ) : null}

          {outOfStock ? (
            <View className="absolute left-2 top-2 rounded-full bg-card/95 px-2 py-1">
              <Text className="text-[10px] font-semibold text-danger">Out of stock</Text>
            </View>
          ) : null}
        </View>

        <View className="px-3 pb-3 pt-2.5">
          <Text
            numberOfLines={2}
            className="min-h-[36px] text-[13px] font-semibold leading-[18px] text-foreground"
          >
            {product.name}
          </Text>

          <Text numberOfLines={1} className="mt-0.5 text-[11px] text-muted-foreground">
            SKU: {product.sku || "—"}
          </Text>

          <View className="mt-2 flex-row items-baseline gap-1">
            <Text className="text-[15px] font-bold text-primary">
              {formatCurrency(product.sellingPrice)}
            </Text>
            <Text numberOfLines={1} className="flex-1 text-[11px] text-muted-foreground">
              / {product.unit || "unit"}
            </Text>
          </View>

          <Text
            numberOfLines={1}
            className={cn(
              "mt-1.5 text-[11px] font-medium",
              outOfStock
                ? "text-danger"
                : lowStock
                  ? "text-warning"
                  : "text-muted-foreground"
            )}
          >
            {stockLabel}
          </Text>
        </View>
      </Pressable>
    </View>
  );
}
