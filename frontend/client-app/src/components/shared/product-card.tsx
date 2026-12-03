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
  const selected = inCart > 0;

  const stockLabel = outOfStock
    ? "Out of stock"
    : lowStock
      ? `Low stock: ${product.stockQuantity}`
      : `${product.stockQuantity} in stock`;

  return (
    <Card
      padded={false}
      className={cn(
        "flex-1 overflow-hidden rounded-2xl border bg-card",
        selected ? "border-primary" : "border-border",
        outOfStock && !selected && "opacity-95"
      )}
    >
      <Pressable
        onPress={() => {
          if (outOfStock) return;
          if (hideQuantityControls) {
            onIncrement();
            return;
          }
          if (canAdd) onIncrement();
        }}
        disabled={outOfStock && !hideQuantityControls}
        accessibilityRole="button"
        accessibilityLabel={
          outOfStock
            ? `${product.name}, out of stock`
            : selected
              ? `${product.name}, selected`
              : `Select ${product.name}`
        }
        className="flex-1 active:opacity-95"
      >
        <View className="relative bg-secondary/40">
          <ProductImage
            source={product.image}
            className="w-full border-b border-border"
            style={{ aspectRatio: 1 }}
            iconSize={28}
          />

          {showFavorite ? (
            <View className="absolute left-2 top-2">
              <FavoriteButton productId={product.id} />
            </View>
          ) : null}

          <Pressable
            onPress={onInfo}
            hitSlop={6}
            accessibilityRole="button"
            accessibilityLabel={`View details for ${product.name}`}
            className="absolute right-2 top-2 h-8 w-8 items-center justify-center rounded-full border border-border bg-card/95 active:bg-accent"
          >
            <Info size={15} color={colors.textSecondary} />
          </Pressable>

          {selected ? (
            <View className="absolute bottom-2 right-2 h-6 w-6 items-center justify-center rounded-full bg-primary">
              <Check size={14} color={colors.white} strokeWidth={3} />
            </View>
          ) : null}

          {outOfStock ? (
            <View className="absolute inset-x-0 bottom-0 bg-danger/90 px-2 py-1.5">
              <Text className="text-center text-[11px] font-semibold text-white">
                Out of stock
              </Text>
            </View>
          ) : null}
        </View>

        <View className="flex-1 p-3">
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

          <Text numberOfLines={1} className="mt-1 text-[11px] text-muted-foreground">
            SKU: {product.sku || "—"}
          </Text>

          <View className="mt-2 flex-row items-baseline gap-1">
            <Text className="text-[16px] font-bold text-primary">
              {formatCurrency(product.sellingPrice)}
            </Text>
            <Text numberOfLines={1} className="flex-1 text-[12px] text-muted-foreground">
              / {product.unit || "unit"}
            </Text>
          </View>

          <View className="mt-2 border-t border-border pt-2">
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
              {stockLabel}
            </Text>
          </View>
        </View>
      </Pressable>

      <View className="px-3 pb-3">
        {hideQuantityControls ? (
          <Pressable
            onPress={() => {
              if (outOfStock) return;
              onIncrement();
            }}
            disabled={outOfStock}
            accessibilityRole="button"
            accessibilityLabel={selected ? `Remove ${product.name}` : `Select ${product.name}`}
            className={cn(
              "h-10 flex-row items-center justify-center gap-1.5 rounded-full border",
              selected
                ? "border-primary bg-primary-light"
                : outOfStock
                  ? "border-border bg-secondary/40"
                  : "border-primary/30 bg-card"
            )}
          >
            {selected ? (
              <>
                <Check size={14} color={colors.primary} strokeWidth={2.5} />
                <Text variant="small" weight="semibold" tone="primary">
                  Selected
                </Text>
              </>
            ) : (
              <Text
                variant="small"
                weight="medium"
                className={outOfStock ? "text-muted-foreground" : "text-primary"}
              >
                {outOfStock ? "Unavailable" : "Select"}
              </Text>
            )}
          </Pressable>
        ) : (
          <View
            className={cn(
              "flex-row items-center overflow-hidden rounded-full border",
              selected ? "border-primary/20 bg-primary-light" : "border-border bg-card"
            )}
          >
            <Pressable
              onPress={onDecrement}
              disabled={inCart === 0}
              hitSlop={4}
              accessibilityRole="button"
              accessibilityLabel={`Remove one ${product.name} from cart`}
              className={cn(
                "h-10 w-10 items-center justify-center active:bg-secondary",
                inCart === 0 && "opacity-40"
              )}
            >
              <Minus size={16} color={inCart === 0 ? colors.textSecondary : colors.primary} />
            </Pressable>
            <View className="flex-1 items-center justify-center">
              <Text variant="small" weight="semibold" tone={selected ? "primary" : "muted"}>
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
                "h-10 w-10 items-center justify-center active:bg-secondary",
                !canAdd && "opacity-40"
              )}
            >
              <Plus size={16} color={canAdd ? colors.primary : colors.textSecondary} />
            </Pressable>
          </View>
        )}
      </View>
    </Card>
  );
}
