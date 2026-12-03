import { colors } from "@/theme";
import React, { useEffect, useMemo, useState } from "react";
import {
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Minus,
  Plus,
  Trash2,
} from "lucide-react-native";
import {
  useNavigation,
  useRoute,
  type RouteProp,
} from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useAuth } from "@/hooks/use-auth";
import { useOrderCart } from "@/features/branch/orders/hooks/use-order-cart";
import { listProducts } from "@/services/product.service";
import { createBranchOrder } from "@/services/branch-order.service";
import { getBranchById } from "@/services/directory.service";
import type { Product } from "@/types/product";
import type { BranchOrderStatus } from "@/types/branch-order";
import { Text } from "@/components/ui/text";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ProductGridSkeleton } from "@/components/shared/product-grid-skeleton";
import { ErrorState } from "@/components/shared/error-state";
import { EmptyState } from "@/components/shared/empty-state";
import { ProductImage } from "@/components/shared/product-image";
import { ProductDetailsSheet } from "@/components/shared/product-details-sheet";
import { SuccessDialog } from "@/components/shared/success-dialog";
import { ConfirmationDialog } from "@/components/shared/confirmation-dialog";
import { ProductCard } from "@/components/shared/product-card";
import { CategoryChips } from "@/components/shared/category-chips";
import { ProductSearchBar } from "@/components/shared/product-search-bar";
import { StepBottomNav } from "@/components/shared/step-bottom-nav";
import {
  WizardHeader,
  type WizardStep,
} from "@/components/shared/wizard-header";
import type { BranchStackParamList } from "@/app/navigation/types";
import { formatCurrency } from "@/lib/utils";

type Step = "products" | "quantity" | "review" | "submit";

const STEPS: WizardStep<Step>[] = [
  { key: "products", label: "Select Products" },
  { key: "quantity", label: "Enter Quantity" },
  { key: "review", label: "Review Order" },
  { key: "submit", label: "Submit" },
];

const STEP_ORDER: Step[] = ["products", "quantity", "review", "submit"];

function formatStatus(status: BranchOrderStatus): string {
  return status
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function QuantityField({
  value,
  max,
  onChange,
}: {
  value: number;
  max: number;
  onChange: (next: number) => void;
}) {
  const [draft, setDraft] = useState(String(value));
  const [prevValue, setPrevValue] = useState(value);
  if (prevValue !== value) {
    setPrevValue(value);
    setDraft(String(value));
  }

  const clamp = (n: number) => Math.max(1, Math.min(max, n));

  const commit = () => {
    const parsed = Number.parseInt(draft, 10);
    if (Number.isNaN(parsed)) {
      setDraft(String(value));
      return;
    }
    const next = clamp(parsed);
    setDraft(String(next));
    if (next !== value) onChange(next);
  };

  return (
    <View className="flex-row items-center overflow-hidden rounded-full border border-primary/20 bg-primary-light">
      <Pressable
        onPress={() => onChange(clamp(value - 1))}
        disabled={value <= 1}
        hitSlop={4}
        accessibilityRole="button"
        accessibilityLabel="Decrease quantity"
        className="h-11 w-11 items-center justify-center active:bg-white/60"
      >
        <Minus size={17} color={value <= 1 ? colors.textSecondary : colors.primary} />
      </Pressable>
      <TextInput
        value={draft}
        onChangeText={(text) => setDraft(text.replace(/[^\d]/g, ""))}
        onBlur={commit}
        onSubmitEditing={commit}
        keyboardType="number-pad"
        inputMode="numeric"
        maxLength={7}
        selectTextOnFocus
        className="h-11 min-w-12 flex-1 px-1 text-center text-base font-semibold text-primary"
        accessibilityLabel="Quantity"
      />
      <Pressable
        onPress={() => onChange(clamp(value + 1))}
        disabled={value >= max}
        hitSlop={4}
        accessibilityRole="button"
        accessibilityLabel="Increase quantity"
        className="h-11 w-11 items-center justify-center active:bg-white/60"
      >
        <Plus size={17} color={value >= max ? colors.textSecondary : colors.primary} />
      </Pressable>
    </View>
  );
}

export function OrderCreateScreen() {
  const navigation =
    useNavigation<NativeStackNavigationProp<BranchStackParamList>>();
  const route = useRoute<RouteProp<BranchStackParamList, "OrderCreate">>();
  const { user } = useAuth();
  const cart = useOrderCart();

  const [step, setStep] = useState<Step>(() => {
    const initial = route.params?.initialStep as string | undefined;
    if (initial === "quantity" || initial === "cart") return "quantity";
    if (initial === "review") return "review";
    if (initial === "submit") return "submit";
    return "products";
  });
  const [products, setProducts] = useState<Product[]>([]);
  const [branchName, setBranchName] = useState<string>("Branch");
  const [branchContact, setBranchContact] = useState<string | null>(null);
  const [branchAddress, setBranchAddress] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [productQuery, setProductQuery] = useState("");
  const [category, setCategory] = useState("all");
  const [showCategoryChips, setShowCategoryChips] = useState(true);
  const [detailProduct, setDetailProduct] = useState<Product | null>(null);
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [confirmSubmit, setConfirmSubmit] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmedReference, setConfirmedReference] = useState<string | null>(null);
  const [confirmedStatus, setConfirmedStatus] = useState<string | null>(null);

  const branchId = user?.branchId ?? "";

  const load = async () => {
    setLoadError(null);
    try {
      const [p, branch] = await Promise.all([
        listProducts(),
        branchId ? getBranchById(branchId) : Promise.resolve(null),
      ]);
      setProducts(p);
      setBranchName(branch?.name ?? user?.fullName ?? "Branch");
      setBranchContact(branch?.contactNumber ?? user?.contactNumber ?? null);
      setBranchAddress(branch?.address ?? user?.address ?? null);
    } catch {
      setLoadError("Failed to load products.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- async load sets state after await
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const stockByProductId = useMemo(() => {
    const map = new Map<string, number>();
    for (const p of products) map.set(p.id, p.stockQuantity);
    return map;
  }, [products]);

  const imageFor = (productId: string) =>
    products.find((p) => p.id === productId)?.image;

  const stockFor = (productId: string): number | undefined =>
    stockByProductId.get(productId);

  const quantityIssues = useMemo(() => {
    if (loading) return [];
    return cart.items.filter((item) => {
      const stock = stockByProductId.get(item.productId);
      if (stock === undefined) return true;
      return stock <= 0 || item.quantity > stock;
    });
  }, [cart.items, stockByProductId, loading]);

  const categories = useMemo(
    () =>
      Array.from(new Set(products.map((p) => p.categoryName)))
        .filter(Boolean)
        .sort(),
    [products],
  );

  const filteredProducts = useMemo(() => {
    const q = productQuery.trim().toLowerCase();
    return products.filter((p) => {
      const matchesQuery =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.categoryName.toLowerCase().includes(q);
      const matchesCategory = category === "all" || p.categoryName === category;
      return matchesQuery && matchesCategory;
    });
  }, [products, productQuery, category]);

  const detailInCart = detailProduct
    ? (cart.items.find((i) => i.productId === detailProduct.id)?.quantity ?? 0)
    : 0;

  const goTo = (next: Step) => {
    setError(null);
    setStep(next);
  };

  const onBack = () => {
    const index = STEP_ORDER.indexOf(step);
    if (index > 0) {
      goTo(STEP_ORDER[index - 1]);
    } else {
      navigation.goBack();
    }
  };

  const onContinue = () => {
    if (step === "products") return goTo("quantity");
    if (step === "quantity") {
      if (cart.items.length === 0) {
        setError("Select at least one product before continuing.");
        return;
      }
      if (quantityIssues.length > 0) {
        setError("Adjust quantities to match available stock before continuing.");
        return;
      }
      return goTo("review");
    }
    if (step === "review") return goTo("submit");
  };

  const onAddFromDetails = (product: Product, quantity: number) => {
    const max = Math.max(0, product.stockQuantity);
    const existing = cart.items.find((i) => i.productId === product.id)?.quantity ?? 0;
    const next = Math.min(max, existing + Math.max(1, quantity));
    if (next <= 0) return;
    if (existing > 0) cart.setQuantity(product.id, next);
    else cart.addItem(product, next);
    setDetailProduct(null);
  };

  const submitOrder = async () => {
    if (submitting || cart.items.length === 0) return;
    if (quantityIssues.length > 0) {
      setError("Adjust quantities to match available stock before submitting.");
      setConfirmSubmit(false);
      goTo("quantity");
      return;
    }
    if (!branchId) {
      setError("Your account is not linked to a branch. Contact an administrator.");
      setConfirmSubmit(false);
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const order = await createBranchOrder({
        branchId,
        items: cart.items,
        notes: notes.trim() || undefined,
      });
      cart.clear();
      setConfirmSubmit(false);
      setConfirmedReference(order.reference);
      setConfirmedStatus(formatStatus(order.status));
    } catch (submitError) {
      setError(
        submitError instanceof Error && submitError.message
          ? submitError.message
          : "Failed to submit branch order. Please try again.",
      );
      setConfirmSubmit(false);
    } finally {
      setSubmitting(false);
    }
  };

  const bottomBar = (primaryLabel: string, primaryAction: () => void, opts?: { primaryDisabled?: boolean; primaryLoading?: boolean }) => (
    <View className="border-t border-border bg-card px-6 py-4">
      {error ? (
        <View className="mb-3 flex-row items-start gap-2.5 rounded-md border border-danger/30 bg-danger/5 px-3 py-2.5">
          <AlertCircle size={14} color={colors.error} style={{ marginTop: 2 }} />
          <Text variant="small" tone="danger" className="flex-1">
            {error}
          </Text>
        </View>
      ) : null}
      <View className="flex-row gap-3">
        <Button
          label="Back"
          variant="outline"
          size="control"
          className="flex-1"
          fullWidth
          leftIcon={<ChevronLeft size={18} color={colors.text} />}
          onPress={onBack}
          disabled={submitting}
        />
        <Button
          label={primaryLabel}
          size="control"
          className="flex-1"
          fullWidth
          rightIcon={!opts?.primaryLoading ? <ChevronRight size={18} color={colors.white} /> : undefined}
          onPress={primaryAction}
          disabled={opts?.primaryDisabled || submitting}
          loading={opts?.primaryLoading}
        />
      </View>
    </View>
  );

  return (
    <SafeAreaView edges={["top", "bottom"]} className="flex-1 bg-secondary">
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        className="flex-1"
      >
        <WizardHeader
          title="Create Branch Order"
          steps={STEPS}
          activeStep={step}
          onBack={onBack}
        />

        {step === "products" ? (
          <View className="flex-1">
            <View className="flex-1 px-4 pt-3">
              <ProductSearchBar
                value={productQuery}
                onChangeText={setProductQuery}
                placeholder="Search products, SKU, or category"
                onFilterPress={() => setShowCategoryChips((v) => !v)}
                filterActive={category !== "all" || showCategoryChips}
              />

              {showCategoryChips ? (
                <CategoryChips
                  categories={categories}
                  value={category}
                  onChange={setCategory}
                  className="mt-3"
                />
              ) : null}

              {loading ? (
                <ProductGridSkeleton />
              ) : loadError ? (
                <ErrorState
                  description={loadError}
                  onRetry={() => {
                    setLoading(true);
                    void load();
                  }}
                />
              ) : (
                <FlatList
                  data={(filteredProducts.length % 2 === 1
                    ? [...filteredProducts, null]
                    : filteredProducts) as (Product | null)[]}
                  keyExtractor={(p, i) => p?.id ?? `placeholder-${i}`}
                  className="mt-3"
                  numColumns={2}
                  columnWrapperStyle={{ gap: 12 }}
                  contentContainerStyle={{ gap: 12, paddingBottom: 16, flexGrow: 1 }}
                  keyboardShouldPersistTaps="handled"
                  ListEmptyComponent={
                    <EmptyState
                      title="No products found"
                      description={
                        category !== "all" || productQuery.trim()
                          ? "Try adjusting your search or category filter."
                          : "No products are available right now."
                      }
                    />
                  }
                  renderItem={({ item }) => {
                    if (!item) return <View className="flex-1" />;
                    const inCart =
                      cart.items.find((i) => i.productId === item.id)?.quantity ?? 0;
                    return (
                      <ProductCard
                        product={item}
                        hideQuantityControls
                        inCart={inCart}
                        onIncrement={() => {
                          if (inCart > 0) {
                            cart.removeItem(item.id);
                            return;
                          }
                          if (item.stockQuantity <= 0) return;
                          cart.addItem(item, 1);
                        }}
                        onDecrement={() => cart.setQuantity(item.id, inCart - 1)}
                        onInfo={() => setDetailProduct(item)}
                      />
                    );
                  }}
                />
              )}
            </View>

            <StepBottomNav
              onBack={onBack}
              onContinue={onContinue}
              continueLabel={
                cart.items.length > 0 ? `Continue (${cart.totalQuantity})` : "Continue"
              }
              continueDisabled={cart.items.length === 0}
              error={error}
            />
          </View>
        ) : null}

        {step === "quantity" ? (
          <View className="flex-1">
            <View className="flex-1 px-6 pt-4">
              {cart.items.length === 0 ? (
                <EmptyState
                  title="No products selected"
                  description="Go back and select products to include in this branch order."
                  actionLabel="Select products"
                  onAction={() => goTo("products")}
                />
              ) : (
                <FlatList
                  data={cart.items}
                  keyExtractor={(i) => i.productId}
                  contentContainerStyle={{ paddingBottom: 16 }}
                  keyboardShouldPersistTaps="handled"
                  ListHeaderComponent={
                    <View className="mb-3 rounded-xl border border-border bg-card px-4 py-3">
                      <Text variant="small" tone="muted">
                        Selected items
                      </Text>
                      <Text weight="semibold">
                        {cart.totalQuantity} item{cart.totalQuantity === 1 ? "" : "s"} · {formatCurrency(cart.subtotal)}
                      </Text>
                    </View>
                  }
                  renderItem={({ item }) => {
                    const stock = stockFor(item.productId);
                    const invalid = stock === undefined || stock <= 0 || item.quantity > stock;
                    return (
                      <Card className="mb-3">
                        <View className="flex-row items-start gap-3">
                          <ProductImage
                            source={imageFor(item.productId)}
                            className="h-16 w-16 rounded-lg border border-border"
                            iconSize={20}
                          />
                          <View className="flex-1">
                            <Text weight="semibold">{item.productName}</Text>
                            <Text variant="small" tone="muted" className="mt-0.5">
                              {formatCurrency(item.unitPrice)} per unit
                            </Text>
                            <Text
                              variant="small"
                              tone={stock === undefined || stock <= 0 ? "danger" : stock <= 5 ? "warning" : "muted"}
                              className="mt-0.5"
                            >
                              {stock === undefined
                                ? "Stock unavailable"
                                : stock <= 0
                                  ? "Out of stock"
                                  : `${stock} available`}
                            </Text>
                          </View>
                          <Pressable
                            onPress={() => cart.removeItem(item.productId)}
                            hitSlop={8}
                            accessibilityRole="button"
                            accessibilityLabel={`Remove ${item.productName}`}
                            className="h-9 w-9 items-center justify-center rounded-full active:bg-danger/10"
                          >
                            <Trash2 size={18} color={colors.error} />
                          </Pressable>
                        </View>

                        <View className="mt-3 flex-row items-center justify-between gap-3">
                          <View className="w-44">
                            <QuantityField
                              value={item.quantity}
                              max={Math.max(1, stock ?? item.quantity)}
                              onChange={(v) => cart.setQuantity(item.productId, v)}
                            />
                          </View>
                          <View className="items-end">
                            <Text variant="small" tone="muted">
                              Subtotal
                            </Text>
                            <Text weight="bold" tone="primary">
                              {formatCurrency(item.subtotal)}
                            </Text>
                          </View>
                        </View>

                        {invalid ? (
                          <Text variant="small" tone="danger" className="mt-2">
                            {stock === undefined
                              ? "Product stock information is unavailable. Please refresh and try again."
                              : stock <= 0
                                ? "This product is out of stock. Remove it to continue."
                                : `Quantity exceeds available stock (${stock}).`}
                          </Text>
                        ) : null}
                      </Card>
                    );
                  }}
                />
              )}
            </View>

            {bottomBar("Review order", onContinue, {
              primaryDisabled: cart.items.length === 0,
            })}
          </View>
        ) : null}

        {step === "review" ? (
          <View className="flex-1">
            <ScrollView className="flex-1 px-6 pt-4" contentContainerStyle={{ paddingBottom: 16 }}>
              <Card>
                <Text variant="label" tone="muted">
                  BRANCH INFORMATION
                </Text>
                <Text weight="semibold" className="mt-1">
                  {branchName}
                </Text>
                <Text variant="small" tone="muted" className="mt-0.5">
                  {user?.fullName ?? "Branch staff"}
                </Text>
                {branchContact ? (
                  <Text variant="small" tone="muted" className="mt-0.5">
                    {branchContact}
                  </Text>
                ) : null}
                {branchAddress ? (
                  <Text variant="small" tone="muted" className="mt-0.5">
                    {branchAddress}
                  </Text>
                ) : null}
              </Card>

              <Card className="mt-4">
                <Text variant="label" tone="muted">
                  ORDER ITEMS
                </Text>
                {cart.items.map((item) => (
                  <View
                    key={item.productId}
                    className="mt-3 flex-row items-start justify-between gap-3 border-b border-border pb-3 last:border-b-0 last:pb-0"
                  >
                    <View className="flex-1">
                      <Text weight="medium">{item.productName}</Text>
                      <Text variant="small" tone="muted">
                        {formatCurrency(item.unitPrice)} × {item.quantity}
                      </Text>
                    </View>
                    <Text weight="semibold">{formatCurrency(item.subtotal)}</Text>
                  </View>
                ))}
                <View className="mt-4 border-t border-border pt-3">
                  <View className="flex-row items-center justify-between">
                    <Text tone="muted">Total quantity</Text>
                    <Text weight="semibold">{cart.totalQuantity}</Text>
                  </View>
                  <View className="mt-1 flex-row items-center justify-between">
                    <Text weight="semibold">Total amount</Text>
                    <Text variant="h3" weight="bold" tone="primary">
                      {formatCurrency(cart.subtotal)}
                    </Text>
                  </View>
                </View>
              </Card>

              <View className="mt-4">
                <Input
                  size="control"
                  label="Notes (optional)"
                  value={notes}
                  onChangeText={setNotes}
                  placeholder="Add restock notes or instructions..."
                />
              </View>
            </ScrollView>

            {bottomBar("Continue to submit", onContinue, {
              primaryDisabled: cart.items.length === 0,
            })}
          </View>
        ) : null}

        {step === "submit" ? (
          <View className="flex-1">
            <ScrollView className="flex-1 px-6 pt-4" contentContainerStyle={{ paddingBottom: 16 }} keyboardShouldPersistTaps="handled">
              <Card>
                <Text variant="label" tone="muted">
                  SUBMIT BRANCH ORDER
                </Text>
                <Text weight="semibold" className="mt-1">
                  {branchName}
                </Text>
                <Text variant="small" tone="muted" className="mt-1">
                  Review the final order summary below. When you submit, the order will be sent to administrators for processing.
                </Text>
              </Card>

              <Card className="mt-4">
                <Text variant="label" tone="muted">
                  ORDER SUMMARY
                </Text>
                {cart.items.map((item) => (
                  <View
                    key={item.productId}
                    className="mt-3 flex-row items-center justify-between gap-3"
                  >
                    <View className="flex-1">
                      <Text weight="medium">{item.productName}</Text>
                      <Text variant="small" tone="muted">
                        {item.quantity} × {formatCurrency(item.unitPrice)}
                      </Text>
                    </View>
                    <Text weight="semibold">{formatCurrency(item.subtotal)}</Text>
                  </View>
                ))}
                <View className="mt-4 border-t border-border pt-3">
                  <View className="flex-row items-center justify-between">
                    <Text tone="muted">Items</Text>
                    <Text weight="medium">{cart.items.length}</Text>
                  </View>
                  <View className="mt-1 flex-row items-center justify-between">
                    <Text tone="muted">Total quantity</Text>
                    <Text weight="medium">{cart.totalQuantity}</Text>
                  </View>
                  <View className="mt-1 flex-row items-center justify-between">
                    <Text weight="semibold">Total amount</Text>
                    <Text variant="h3" weight="bold" tone="primary">
                      {formatCurrency(cart.subtotal)}
                    </Text>
                  </View>
                </View>
              </Card>

              {notes.trim() ? (
                <Card className="mt-4">
                  <Text variant="label" tone="muted">
                    NOTES
                  </Text>
                  <Text className="mt-1">{notes.trim()}</Text>
                </Card>
              ) : null}

              <View className="mt-4 rounded-xl border border-primary/20 bg-primary-light px-4 py-3">
                <Text variant="small" weight="medium" tone="primary">
                  This order will be placed as Pending and associated with your authenticated branch account.
                </Text>
              </View>
            </ScrollView>

            {bottomBar("Submit order", () => setConfirmSubmit(true), {
              primaryDisabled: cart.items.length === 0 || submitting,
              primaryLoading: submitting,
            })}
          </View>
        ) : null}
      </KeyboardAvoidingView>

      <ProductDetailsSheet
        product={detailProduct}
        inCart={detailInCart}
        onClose={() => setDetailProduct(null)}
        onAdd={onAddFromDetails}
      />

      <ConfirmationDialog
        visible={confirmSubmit}
        title="Submit branch order?"
        description="Your branch order will be submitted for administrator review. Please confirm that the products and quantities are correct."
        confirmLabel={submitting ? "Submitting..." : "Submit Order"}
        cancelLabel="Cancel"
        onConfirm={() => {
          void submitOrder();
        }}
        onCancel={() => {
          if (!submitting) setConfirmSubmit(false);
        }}
      />

      <SuccessDialog
        visible={confirmedReference !== null}
        title="Branch order submitted"
        description="Your order has been submitted successfully and is now pending review."
        reference={confirmedReference}
        statusLabel="Current status"
        status={confirmedStatus}
        confirmLabel="Go to Order History"
        onConfirm={() => {
          setConfirmedReference(null);
          setConfirmedStatus(null);
          navigation.navigate("BranchTabs", { screen: "Orders" });
        }}
      />
    </SafeAreaView>
  );
}