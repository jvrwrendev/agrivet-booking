import { colors } from "@/theme";
import React from "react";
import { Pressable, ScrollView, useWindowDimensions, View } from "react-native";
import { ChevronRight, Package } from "lucide-react-native";
import { formatCurrency } from "@/lib/utils";
import { getProductStockStatus, type Product } from "@/types/product";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { SectionHeader } from "@/components/ui/section-header";
import { Skeleton } from "@/components/ui/skeleton";
import { Text } from "@/components/ui/text";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { ProductImage } from "@/components/shared/product-image";

interface RecommendedProductsProps {
  products: Product[];
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  onPressProduct: (product: Product) => void;
  onBrowseCatalog: () => void;
}

const CARD_WIDTH = 208;

function CardSkeleton() {
  return (
    <Card
      padded={false}
      className="overflow-hidden"
      style={{ width: CARD_WIDTH }}
    >
      <Skeleton className="h-32 w-full rounded-none" />
      <View className="p-3">
        <Skeleton className="h-2.5 w-1/2" />
        <Skeleton className="mt-2 h-3.5 w-full" />
        <Skeleton className="mt-1.5 h-3.5 w-3/4" />
        <Skeleton className="mt-3 h-3 w-1/3" />
      </View>
    </Card>
  );
}

function ProductCard({
  product,
  onPress,
  className,
}: {
  product: Product;
  onPress: () => void;
  className?: string;
}) {
  const stockStatus = getProductStockStatus(product);
  const outOfStock = stockStatus === "out_of_stock";
  const stockLabel = outOfStock
    ? "Out of stock"
    : `${product.stockQuantity} left`;
  const stockTone = outOfStock
    ? "danger"
    : stockStatus === "in_stock"
      ? "success"
      : "warning";

  return (
    <Card
      padded={false}
      className={className ?? "overflow-hidden"}
      style={className ? undefined : { width: CARD_WIDTH }}
    >
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={`View ${product.name}, ${stockLabel}`}
        className="active:opacity-80"
      >
        <View>
          <ProductImage
            source={product.image}
            accessibilityLabel={`${product.name} image`}
            className="h-32 w-full border-b border-border"
            iconSize={28}
          />
          {outOfStock ? (
            <View className="absolute inset-0 items-center justify-center bg-card/60">
              <View className="rounded-full bg-foreground/90 px-3 py-1">
                <Text variant="small" weight="semibold" className="text-white">
                  Out of stock
                </Text>
              </View>
            </View>
          ) : null}
        </View>

        <View className="p-3">
          <Text
            variant="small"
            tone="muted"
            numberOfLines={1}
            className="text-[11px] uppercase tracking-wide"
          >
            {product.categoryName}
          </Text>
          <Text
            weight="semibold"
            numberOfLines={2}
            className="mt-1 min-h-[40px] text-sm leading-5"
          >
            {product.name}
          </Text>
          <Text weight="bold" tone="primary" className="mt-1.5 text-sm">
            {formatCurrency(product.sellingPrice)}
            <Text variant="small" tone="muted" weight="regular">
              {" "}
              / {product.unit}
            </Text>
          </Text>
          <View className="mt-2">
            <Badge label={stockLabel} tone={stockTone} />
          </View>
        </View>
      </Pressable>
    </Card>
  );
}

export function RecommendedProducts({
  products,
  loading,
  error,
  onRetry,
  onPressProduct,
  onBrowseCatalog,
}: RecommendedProductsProps) {
  const subtitle = "Popular with your branch and recently stocked";
  const { width } = useWindowDimensions();
  const showBrowseAction = width >= 560;

  return (
    <View>
      <SectionHeader
        title="Recommended Products for You"
        subtitle={subtitle}
        action={
          showBrowseAction ? (
            <Button
              variant="outline"
              size="sm"
              label="Browse catalog"
              rightIcon={
                <ChevronRight size={14} color={colors.textSecondary} />
              }
              onPress={onBrowseCatalog}
            />
          ) : undefined
        }
      />

      {loading ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 12, paddingRight: 4 }}
        >
          {Array.from({ length: 4 }).map((_, index) => (
            <CardSkeleton key={index} />
          ))}
        </ScrollView>
      ) : error ? (
        <ErrorState description={error} onRetry={onRetry} />
      ) : products.length === 0 ? (
        <EmptyState
          icon={<Package size={24} color={colors.textSecondary} />}
          title="No products available"
          description="Products will appear here once they are added to the catalog."
        />
      ) : (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 12, paddingRight: 4 }}
        >
          {products.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              className="w-[160px] flex-none"
              onPress={() => onPressProduct(product)}
            />
          ))}
        </ScrollView>
      )}
    </View>
  );
}
