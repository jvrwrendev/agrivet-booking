import { colors, radius } from "@/theme";
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  View,
  useWindowDimensions,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  ChevronRight,
  LayoutGrid,
  Package,
  Shapes,
} from "lucide-react-native";
import {
  useNavigation,
  useRoute,
  type RouteProp,
} from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useAuth } from "@/hooks/use-auth";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { LoadingState } from "@/components/shared/loading-state";
import { ModuleHeader } from "@/components/shared/module-header";
import { CategoryChips } from "@/components/shared/category-chips";
import { ProductCard } from "@/components/shared/product-card";
import { ProductGridSkeleton } from "@/components/shared/product-grid-skeleton";
import { ProductSearchBar } from "@/components/shared/product-search-bar";
import { Card } from "@/components/ui/card";
import { Text } from "@/components/ui/text";
import { cn } from "@/lib/utils";
import { listCategories } from "@/services/category.service";
import { listProductsPage } from "@/services/product.service";
import { useRealtimeRefresh } from "@/hooks/use-realtime-refresh";
import type { Category } from "@/types/category";
import type { Product } from "@/types/product";

const PAGE_SIZE = 20;
const SCREEN_PADDING = 16;
const GRID_GAP = 12;

type CatalogMode = "products" | "categories";

type CatalogItem =
  | { kind: "product"; product: Product }
  | { kind: "category"; category: Category };

type CatalogNavigation = NativeStackNavigationProp<{
  CatalogProductDetail: { productId: string };
}>;

type CatalogRoute = RouteProp<
  {
    Catalog:
      | {
          categoryId?: string;
          requestId?: number;
        }
      | undefined;
  },
  "Catalog"
>;

export function CatalogScreen() {
  const navigation = useNavigation<CatalogNavigation>();
  const route = useRoute<CatalogRoute>();
  const { user } = useAuth();
  const { width } = useWindowDimensions();
  const cardWidth = Math.floor((width - SCREEN_PADDING * 2 - GRID_GAP) / 2);
  const showFavorite = user?.role !== "AGENT";

  const [mode, setMode] = useState<CatalogMode>("products");
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [categoryId, setCategoryId] = useState("all");
  const [showCategoryChips, setShowCategoryChips] = useState(true);

  const [products, setProducts] = useState<Product[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const [categories, setCategories] = useState<Category[]>([]);
  const [categoriesLoading, setCategoriesLoading] = useState(true);
  const [categoriesError, setCategoriesError] = useState<string | null>(null);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const requestId = useRef(0);

  useEffect(() => {
    const requestedCategoryId = route.params?.categoryId;
    if (!requestedCategoryId) return;

    const timer = setTimeout(() => {
      setMode("products");
      setQuery("");
      setDebouncedQuery("");
      setCategoryId(requestedCategoryId);
    }, 0);
    return () => clearTimeout(timer);
  }, [route.params?.categoryId, route.params?.requestId]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(query.trim());
    }, 350);
    return () => clearTimeout(timer);
  }, [query]);

  const loadCategories = useCallback(async () => {
    setCategoriesLoading(true);
    setCategoriesError(null);
    try {
      const list = await listCategories();
      setCategories(list);
    } catch {
      setCategoriesError("Failed to load categories.");
    } finally {
      setCategoriesLoading(false);
    }
  }, []);

  useEffect(() => {
    // Defer out of the effect body so the synchronous loading state is not a
    // cascading render (React Compiler lint rule).
    const timer = setTimeout(() => {
      void loadCategories();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadCategories]);

  const loadProducts = useCallback(
    async (options: { append?: boolean; refresh?: boolean } = {}) => {
      const append = options.append ?? false;
      const targetPage = append ? page + 1 : 1;
      const id = ++requestId.current;

      if (append) {
        setLoadingMore(true);
      } else if (!options.refresh) {
        setLoading(true);
      }
      setError(null);

      try {
        const result = await listProductsPage({
          page: targetPage,
          pageSize: PAGE_SIZE,
          search: debouncedQuery || undefined,
          categoryId: categoryId === "all" ? undefined : categoryId,
          status: "active",
          sortBy: "name",
          sortOrder: "asc",
        });

        // A slower, older request must not overwrite a newer search.
        if (id !== requestId.current) return;

        setProducts((current) => {
          if (!append) return result.products;
          const seen = new Set(current.map((p) => p.id));
          return [
            ...current,
            ...result.products.filter((p) => !seen.has(p.id)),
          ];
        });
        setTotal(result.total);
        setPage(result.page);
        setTotalPages(result.totalPages);
      } catch {
        if (id === requestId.current) {
          setError("Failed to load products. Check your connection.");
        }
      } finally {
        if (id === requestId.current) {
          setLoading(false);
          setLoadingMore(false);
          setRefreshing(false);
        }
      }
    },
    [categoryId, debouncedQuery, page]
  );

  // Reload from the first page whenever filters change.
  useEffect(() => {
    const timer = setTimeout(() => {
      void loadProducts();
    }, 0);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [categoryId, debouncedQuery]);

  useRealtimeRefresh(["products", "categories"], () => {
    void loadProducts({ refresh: true });
    void loadCategories();
  });

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    void Promise.all([loadProducts({ refresh: true }), loadCategories()]);
  }, [loadCategories, loadProducts]);

  const onEndReached = useCallback(() => {
    if (
      mode !== "products" ||
      loading ||
      loadingMore ||
      error ||
      page >= totalPages
    ) {
      return;
    }
    void loadProducts({ append: true });
  }, [error, loadProducts, loading, loadingMore, mode, page, totalPages]);

  const categoryNames = useMemo(
    () => categories.map((category) => category.name),
    [categories]
  );

  const selectedCategoryName =
    categories.find((category) => category.id === categoryId)?.name ?? "all";

  const onCategoryFilterChange = (name: string) => {
    const match = categories.find((category) => category.name === name);
    setCategoryId(match?.id ?? "all");
  };

  const openCategory = (category: Category) => {
    setCategoryId(category.id);
    setMode("products");
  };

  const hasFilters = Boolean(debouncedQuery) || categoryId !== "all";

  const clearFilters = () => {
    setQuery("");
    setDebouncedQuery("");
    setCategoryId("all");
  };

  const data: CatalogItem[] = useMemo(() => {
    if (mode === "categories") {
      return categories.map((category) => ({ kind: "category", category }));
    }
    return products.map((product) => ({ kind: "product", product }));
  }, [categories, mode, products]);

  const renderCategory = (category: Category) => (
    <Pressable
      onPress={() => openCategory(category)}
      accessibilityRole="button"
      accessibilityLabel={`Browse ${category.name}`}
      className="active:opacity-80"
    >
      <Card>
        <View className="flex-row items-center gap-3">
          <View className="h-11 w-11 items-center justify-center rounded-full bg-primary-light">
            <Package size={20} color={colors.primary} />
          </View>
          <View className="flex-1 pr-1">
            <Text weight="semibold" numberOfLines={1}>
              {category.name}
            </Text>
            {category.description ? (
              <Text
                variant="small"
                tone="muted"
                numberOfLines={1}
                className="mt-0.5"
              >
                {category.description}
              </Text>
            ) : null}
            <Text variant="small" tone="primary" className="mt-1">
              {category.productCount}{" "}
              {category.productCount === 1 ? "product" : "products"}
            </Text>
          </View>
          <ChevronRight size={18} color={colors.textSecondary} />
        </View>
      </Card>
    </Pressable>
  );

  const header = (
    <View className="pb-4">
      <ModuleHeader
        eyebrow="Browse"
        title="Catalog"
        subtitle="Browse products by category and view details."
        action={
          <View className="rounded-full border border-border bg-card px-3 py-1.5">
            <Text className="text-[12px] font-semibold text-foreground">
              {mode === "products"
                ? `${total} ${total === 1 ? "Product" : "Products"}`
                : `${categories.length} ${
                    categories.length === 1 ? "Category" : "Categories"
                  }`}
            </Text>
          </View>
        }
        className="mb-4"
      />

      <View
        className="flex-row border border-border bg-card p-1"
        style={{ borderRadius: radius.control }}
      >
        <Pressable
          onPress={() => setMode("products")}
          accessibilityRole="tab"
          accessibilityState={{ selected: mode === "products" }}
          accessibilityLabel="Products"
          style={{ borderRadius: radius.control }}
          className={cn(
            "h-11 flex-1 flex-row items-center justify-center gap-2 border",
            mode === "products"
              ? "border-primary/20 bg-primary-light"
              : "border-transparent bg-transparent"
          )}
        >
          <LayoutGrid
            size={16}
            color={mode === "products" ? colors.primary : colors.textSecondary}
            strokeWidth={1.8}
          />
          <Text
            className={cn(
              "text-[13px] font-semibold",
              mode === "products" ? "text-primary" : "text-muted-foreground"
            )}
          >
            Products
          </Text>
        </Pressable>
        <Pressable
          onPress={() => setMode("categories")}
          accessibilityRole="tab"
          accessibilityState={{ selected: mode === "categories" }}
          accessibilityLabel="Categories"
          style={{ borderRadius: radius.control }}
          className={cn(
            "h-11 flex-1 flex-row items-center justify-center gap-2 border",
            mode === "categories"
              ? "border-primary/20 bg-primary-light"
              : "border-transparent bg-transparent"
          )}
        >
          <Shapes
            size={16}
            color={
              mode === "categories" ? colors.primary : colors.textSecondary
            }
            strokeWidth={1.8}
          />
          <Text
            className={cn(
              "text-[13px] font-semibold",
              mode === "categories" ? "text-primary" : "text-muted-foreground"
            )}
          >
            Categories
          </Text>
        </Pressable>
      </View>

      {mode === "products" ? (
        <View className="mt-4 gap-3">
          <ProductSearchBar
            value={query}
            onChangeText={setQuery}
            placeholder="Search products"
            onFilterPress={() => setShowCategoryChips((v) => !v)}
            filterActive={categoryId !== "all" || showCategoryChips}
          />

          {showCategoryChips ? (
            <CategoryChips
              categories={categoryNames}
              value={selectedCategoryName}
              onChange={onCategoryFilterChange}
            />
          ) : null}

          <View className="flex-row items-center justify-between">
            <Text className="text-[12px] text-muted-foreground">
              {total} {total === 1 ? "product" : "products"}
            </Text>
            {hasFilters ? (
              <Pressable
                onPress={clearFilters}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel="Clear filters"
                className="min-h-[32px] justify-center px-1 active:opacity-70"
              >
                <Text className="text-[12px] font-semibold text-primary">
                  Clear filters
                </Text>
              </Pressable>
            ) : null}
          </View>
        </View>
      ) : (
        <View className="mt-4">
          <Text className="text-[12px] text-muted-foreground">
            Browse products by category
          </Text>
        </View>
      )}
    </View>
  );

  const emptyComponent = (() => {
    if (mode === "categories") {
      return categoriesLoading ? (
        <LoadingState label="Loading categories..." />
      ) : categoriesError ? (
        <ErrorState
          description={categoriesError}
          onRetry={() => void loadCategories()}
        />
      ) : (
        <EmptyState
          icon={<Shapes size={24} color={colors.textSecondary} />}
          title="No categories yet"
          description="Categories will appear here once products are organised."
        />
      );
    }

    if (loading) return <ProductGridSkeleton />;
    if (error) {
      return (
        <ErrorState description={error} onRetry={() => void loadProducts()} />
      );
    }

    return (
      <EmptyState
        icon={<Package size={24} color={colors.textSecondary} />}
        title="No products found"
        description={
          hasFilters
            ? "Try a different search term or category."
            : "There are no products available right now."
        }
        actionLabel={hasFilters ? "Clear filters" : undefined}
        onAction={hasFilters ? clearFilters : undefined}
      />
    );
  })();

  return (
    <SafeAreaView edges={["top"]} className="flex-1 bg-background">
      <FlatList
        key={mode}
        data={data}
        keyExtractor={(item) =>
          item.kind === "product" ? item.product.id : item.category.id
        }
        numColumns={mode === "products" ? 2 : 1}
        columnWrapperStyle={mode === "products" ? { gap: GRID_GAP } : undefined}
        contentContainerStyle={{
          padding: SCREEN_PADDING,
          paddingBottom: 28,
          gap: GRID_GAP,
        }}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.primary}
          />
        }
        ListHeaderComponent={header}
        ListEmptyComponent={emptyComponent}
        ListFooterComponent={
          mode === "products" && products.length > 0 ? (
            <View className="items-center py-4">
              {loadingMore ? (
                <ActivityIndicator color={colors.primary} />
              ) : page >= totalPages ? (
                <Text className="text-[12px] text-muted-foreground">
                  Showing all {total} {total === 1 ? "product" : "products"}
                </Text>
              ) : null}
            </View>
          ) : undefined
        }
        onEndReached={onEndReached}
        onEndReachedThreshold={0.4}
        renderItem={({ item }) =>
          item.kind === "product" ? (
            <View style={{ width: cardWidth }}>
              <ProductCard
                product={item.product}
                catalogMode
                showFavorite={showFavorite}
                onPress={() =>
                  navigation.navigate("CatalogProductDetail", {
                    productId: item.product.id,
                  })
                }
              />
            </View>
          ) : (
            renderCategory(item.category)
          )
        }
      />
    </SafeAreaView>
  );
}
