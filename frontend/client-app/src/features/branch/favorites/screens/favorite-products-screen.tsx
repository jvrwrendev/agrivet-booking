import React, { useCallback, useEffect, useMemo, useState } from "react";
import { FlatList, View, useWindowDimensions } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Heart } from "lucide-react-native";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useFavorites } from "@/hooks/use-favorites";
import { listProducts } from "@/services/product.service";
import type { Product } from "@/types/product";
import type { BranchStackParamList } from "@/app/navigation/types";
import { ScreenHeader } from "@/components/shared/screen-header";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { ProductCard } from "@/components/shared/product-card";
import { ProductGridSkeleton } from "@/components/shared/product-grid-skeleton";
import { Text } from "@/components/ui/text";
import { colors } from "@/theme";

export function FavoriteProductsScreen() {
  const navigation =
    useNavigation<NativeStackNavigationProp<BranchStackParamList>>();
  const { width } = useWindowDimensions();
  const { favoriteIds, hydrated } = useFavorites();
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const cardWidth = Math.floor((width - 16 * 2 - 12) / 2);

  useEffect(() => {
    let cancelled = false;
    const fetchProducts = async () => {
      setLoading(true);
      setError(null);
      try {
        const data = await listProducts();
        if (cancelled) return;
        setProducts(data);
      } catch {
        if (cancelled) return;
        setError("Failed to load favorites.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void fetchProducts();
    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  const favoriteProducts = useMemo(
    () => products.filter((p) => favoriteIds.includes(p.id)),
    [products, favoriteIds]
  );

  const onRetry = useCallback(() => setReloadKey((k) => k + 1), []);

  return (
    <SafeAreaView edges={["top", "bottom"]} className="flex-1 bg-background">
      <View className="flex-1 px-4 pt-3">
        <ScreenHeader
          title="Favorites"
          subtitle="Products you've saved"
          bleedX={16}
          bleedTop={12}
        />

        {!hydrated || loading ? (
          <ProductGridSkeleton />
        ) : error ? (
          <ErrorState description={error} onRetry={onRetry} />
        ) : favoriteProducts.length === 0 ? (
          <EmptyState
            icon={<Heart size={24} color={colors.textSecondary} />}
            title="No favorites yet"
            description="Tap the heart on a product to save it here."
            actionLabel="Browse catalog"
            onAction={() => navigation.navigate("BranchTabs", { screen: "Catalog" })}
          />
        ) : (
          <>
            <Text className="mb-3 text-[12px] text-muted-foreground">
              {favoriteProducts.length} {favoriteProducts.length === 1 ? "favorite" : "favorites"}
            </Text>
            <FlatList
              data={favoriteProducts.length % 2 === 1 ? [...favoriteProducts, null] : favoriteProducts}
              keyExtractor={(item, index) => item?.id ?? `spacer-${index}`}
              numColumns={2}
              columnWrapperStyle={{ gap: 12, marginBottom: 12 }}
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{ paddingBottom: 24 }}
              renderItem={({ item }) =>
                item ? (
                  <View style={{ width: cardWidth }}>
                    <ProductCard
                      product={item}
                      catalogMode
                      onPress={() => navigation.navigate("ProductDetail", { productId: item.id })}
                    />
                  </View>
                ) : (
                  <View style={{ width: cardWidth }} />
                )
              }
            />
          </>
        )}
      </View>
    </SafeAreaView>
  );
}
