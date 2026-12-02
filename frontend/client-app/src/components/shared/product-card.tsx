import { colors } from "@/theme";
import React from "react";
import { Pressable, View } from "react-native";
import { Check, Info, Minus, Plus } from "lucide-react-native";
import { cn, formatCurrency } from "@/lib/utils";
import type { Product } from "@/types/product";
import { Card } from "@/components/ui/card";
import { Text } from "@/components/ui/text";
import { ProductImage } from "@/components/shared/product-image";
import { FavoriteButton } from "@/components/shared/favorite-button";

interface ProductCardProps {
  product: Product;
  inCart: number;
  onIncrement: () => void;
  onDecrement: () => void;
  onInfo: () => void;
  showFavorite?: boolean;
  hideQuantityControls?: boolean;
}

export function ProductCard({
  product,
  inCart,
  onIncrement,
  onDecrement,
  onInfo,
  showFavorite = true,
  hideQuantityControls = false,
}: ProductCardProps) {
  const outOfStock = product.stockQuantity <= 0;
  const lowStock = !outOfStock && product.stockQuantity <= 5;
  const atMax = !outOfStock && inCart >= product.stockQuantity;
  const canAdd = !outOfStock && !atMax;

  return (
    <Card padded={false} className="flex-1 justify-between overflow-hidden rounded-2xl border border-border bg-card">
      <Pressable
        onPress={() => {
          if (!canAdd) return;
          onIncrement();
        }}
        disabled={outOfStock}
        accessibilityRole="button"
        accessibilityLabel={
          outOfStock
            ? `${product.name} is out of stock`
            : `Add ${product.name} to cart`
        }
        className={cn("active:opacity-90", outOfStock && "opacity-60")}
      >
        <View className="relative bg-secondary">
          <ProductImage
            source={product.image}
            className="w-full border-b border-border"
            style={{ aspectRatio: 1 }}
            iconSize={28}
          />
          {outOfStock ? (
            <View className="absolute inset-0 items-center justify-center bg-card/55">
              <View className="rounded-full border border-border bg-card px-2.5 py-1">
                <Text className="text-[11px] font-semibold text-foreground">
                  Out of stock
                </Text>
              </View>
            </View>
          ) : null}
        </View>
        <View className="p-3">
          <Text
            numberOfLines={1}
            className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground"
          >
            {product.categoryName || "Uncategorized"}
          </Text>

          <Text
            numberOfLines={2}
            className="mt-1 min-h-[40px] text-[14px] font-semibold leading-5 text-foreground"
          >
            {product.name}
          </Text>

          <View className="mt-2 flex-row items-end justify-between gap-2">
            <View className="flex-1">
              <Text className="text-[15px] font-bold text-primary">
                {formatCurrency(product.sellingPrice)}
              </Text>
              <Text
                numberOfLines={1}
                className="mt-0.5 text-[12px] text-muted-foreground"
              >
                per {product.unit || "unit"}
              </Text>
            </View>
            <Pressable
              onPress={onInfo}
              hitSlop={6}
              accessibilityRole="button"
              accessibilityLabel={`View details for ${product.name}`}
              className="h-9 w-9 items-center justify-center rounded-full border border-border bg-card active:bg-accent"
            >
              <Info size={15} color={colors.textSecondary} />
            </Pressable>
          </View>

          <View className="mt-2.5 border-t border-border pt-2.5">
            <Text
              numberOfLines={1}
              className={cn(
                "text-[12px] font-medium",
                outOfStock
                  ? "text-danger"
                  : lowStock
                    ? "text-warning"
                    : "text-muted-foreground"
              )}
            >
              {outOfStock
                ? "Out of stock"
                : `${product.stockQuantity} in stock`}
            </Text>
          </View>
        </View>
      </Pressable>
      <View className="absolute right-2 top-2">
        {showFavorite ? <FavoriteButton productId={product.id} /> : null}
      </View>
      <View className="px-3 pb-3">
        {hideQuantityControls ? (
          <View
            className={cn(
              "h-11 flex-row items-center justify-center gap-1.5 overflow-hidden rounded-full border",
              inCart > 0
                ? "border-primary/20 bg-primary-light"
                : "border-border bg-card"
            )}
          >
            {inCart > 0 ? (
              <>
                <Check size={14} color={colors.primary} strokeWidth={3} />
                <Text variant="small" weight="semibold" tone="primary">
                  Added ({inCart})
                </Text>
              </>
            ) : (
              <Text
                variant="small"
                weight="medium"
                tone={outOfStock ? "muted" : "default"}
              >
                {outOfStock ? "Out of stock" : "Tap to add"}
              </Text>
            )}
          </View>
        ) : (
          <View
            className={cn(
              "flex-row items-center overflow-hidden rounded-full border",
              inCart > 0
                ? "border-primary/20 bg-primary-light"
                : "border-border bg-card"
            )}
          >
            <Pressable
              onPress={onDecrement}
              disabled={inCart === 0}
              hitSlop={4}
              accessibilityRole="button"
              accessibilityLabel={`Remove one ${product.name} from cart`}
              className={cn(
                "h-11 w-11 items-center justify-center active:bg-secondary",
                inCart === 0 && "opacity-40"
              )}
            >
              <Minus
                size={16}
                color={inCart === 0 ? colors.textSecondary : colors.primary}
              />
            </Pressable>
            <View className="flex-1 items-center justify-center">
              <Text
                variant="small"
                weight="semibold"
                tone={inCart > 0 ? "primary" : "muted"}
              >
                {inCart}
              </Text>
            </View>
            <Pressable
              onPress={onIncrement}
              disabled={!canAdd}
              hitSlop={4}
              accessibilityRole="button"
              accessibilityLabel={`Add one ${product.name} to cart`}
              className={cn(
                "h-11 w-11 items-center justify-center active:bg-secondary",
                !canAdd && "opacity-40"
              )}
            >
              <Plus
                size={16}
                color={canAdd ? colors.primary : colors.textSecondary}
              />
            </Pressable>
          </View>
        )}
      </View>
    </Card>
  );
}