import { colors } from "@/theme";
import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  FlatList,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { AlertCircle, Search, Trash2 } from "lucide-react-native";
import {
  useNavigation,
  useRoute,
  type RouteProp,
} from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useAuth } from "@/hooks/use-auth";
import { useAgentCart } from "@/hooks/use-agent-cart";
import { listCustomersForAgent } from "@/services/customer.service";
import { listProducts } from "@/services/product.service";
import { createBookingForAgent } from "@/services/booking.service";
import type { Customer } from "@/types/customer";
import type { Product } from "@/types/product";
import { Text } from "@/components/ui/text";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { QuantitySelector } from "@/components/shared/quantity-selector";
import { LoadingState } from "@/components/shared/loading-state";
import { ProductGridSkeleton } from "@/components/shared/product-grid-skeleton";
import { ProductImage } from "@/components/shared/product-image";
import { ProductDetailsSheet } from "@/components/shared/product-details-sheet";
import { LoadingOverlay } from "@/components/ui/LoadingOverlay";
import { ConfirmationDialog } from "@/components/shared/confirmation-dialog";
import { ProductCard } from "@/components/shared/product-card";
import { CategoryPickerModal } from "@/components/shared/category-picker-modal";
import { ProductSearchBar } from "@/components/shared/product-search-bar";
import { StepBottomNav } from "@/components/shared/step-bottom-nav";
import { WizardHeader } from "@/components/shared/wizard-header";
import type { AgentStackParamList } from "@/app/navigation/types";

type Step = "customer" | "products" | "cart" | "review";

const STEPS: { key: Step; label: string }[] = [
  { key: "customer", label: "Customer" },
  { key: "products", label: "Products" },
  { key: "cart", label: "Cart" },
  { key: "review", label: "Review" },
];

export function BookingCreateScreen() {
  const navigation =
    useNavigation<NativeStackNavigationProp<AgentStackParamList>>();
  const route = useRoute<RouteProp<AgentStackParamList, "BookingCreate">>();
  const { user } = useAuth();
  const cart = useAgentCart();

  const [step, setStep] = useState<Step>(() => {
    const initial = route.params?.initialStep;
    if (initial === "products" || initial === "cart" || initial === "review") {
      return initial;
    }
    return "customer";
  });
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [customerQuery, setCustomerQuery] = useState("");
  const [productQuery, setProductQuery] = useState("");
  const [category, setCategory] = useState("all");
  const [categoryModalOpen, setCategoryModalOpen] = useState(false);
  const [detailProduct, setDetailProduct] = useState<Product | null>(null);
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [confirmSubmit, setConfirmSubmit] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmedReference, setConfirmedReference] = useState<string | null>(
    null
  );

  const agentId = user?.agentId ?? "";
  const hydratedCart = useRef(false);

  useEffect(() => {
    if (!cart.hydrated || hydratedCart.current) return;
    hydratedCart.current = true;
    if (
      route.params?.customerId &&
      cart.customer?.id !== route.params.customerId
    ) {
      const found = customers.find((c) => c.id === route.params?.customerId);
      if (found) cart.setCustomer(found);
    }
  }, [cart, customers, route.params?.customerId]);

  useEffect(() => {
    let mounted = true;
    void (async () => {
      try {
        const [c, p] = await Promise.all([
          listCustomersForAgent(agentId),
          listProducts(),
        ]);
        if (!mounted) return;
        setCustomers(c);
        setProducts(p);
      } catch {
        if (mounted) {
          setError(
            "Failed to load your customers and products. Please try again."
          );
        }
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => {
      mounted = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [agentId]);

  const filteredCustomers = useMemo(() => {
    const q = customerQuery.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter(
      (c) =>
        c.fullName.toLowerCase().includes(q) ||
        c.contactNumber.toLowerCase().includes(q)
    );
  }, [customers, customerQuery]);

  const categories = useMemo(
    () =>
      Array.from(new Set(products.map((p) => p.categoryName)))
        .filter(Boolean)
        .sort(),
    [products]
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

  const imageFor = (productId: string) =>
    products.find((p) => p.id === productId)?.image;

  const onAddFromDetails = (product: Product, quantity: number) => {
    cart.addItem(product, quantity);
    setDetailProduct(null);
  };

  const submitBooking = async () => {
    if (submitting || !cart.customer || cart.items.length === 0) {
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const booking = await createBookingForAgent({
        customer: cart.customer,
        agentId,
        agentName: user?.fullName ?? "Agent",
        items: cart.items,
        notes: notes.trim() || undefined,
      });
      cart.clear();
      setConfirmedReference(booking.reference);
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : "Failed to create booking. Please try again.";
      setError(message || "Failed to create booking. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView edges={["top", "bottom"]} className="flex-1 bg-secondary">
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        className="flex-1"
      >
        <WizardHeader
          title="New Booking"
          steps={STEPS}
          activeStep={step}
          onBack={() => {
            const order: Step[] = ["customer", "products", "cart", "review"];
            const index = order.indexOf(step);
            if (index > 0) {
              setStep(order[index - 1]);
            } else {
              navigation.goBack();
            }
          }}
        />

        {step === "customer" ? (
          <View className="flex-1 px-6 pt-4">
            <Input
              size="control"
              value={customerQuery}
              onChangeText={setCustomerQuery}
              placeholder="Search customers"
              autoCapitalize="none"
              leftIcon={<Search size={18} color={colors.textSecondary} />}
            />
            {loading ? (
              <LoadingState label="Loading customers..." />
            ) : (
              <FlatList
                data={filteredCustomers}
                keyExtractor={(c) => c.id}
                className="mt-4"
                ListEmptyComponent={
                  <Text tone="muted" className="mt-8 text-center">
                    No customers found.
                  </Text>
                }
                renderItem={({ item }) => (
                  <Pressable
                    onPress={() => {
                      cart.setCustomer(item);
                      setStep("products");
                    }}
                    className="active:opacity-90"
                  >
                    <Card className="mb-2">
                      <Text weight="semibold">{item.fullName}</Text>
                      <Text variant="small" tone="muted" className="mt-0.5">
                        {item.contactNumber} • {item.address}
                      </Text>
                    </Card>
                  </Pressable>
                )}
              />
            )}
          </View>
        ) : null}

        {step === "products" ? (
          <View className="flex-1">
            <View className="flex-1 px-4 pt-3">
              {cart.customer ? (
                <Card className="mb-3 flex-row items-center justify-between rounded-xl border border-border px-3 py-2.5">
                  <View className="flex-1">
                    <Text variant="small" tone="muted">
                      Customer
                    </Text>
                    <Text weight="semibold" numberOfLines={1}>{cart.customer.fullName}</Text>
                  </View>
                  <Pressable onPress={() => setStep("customer")} hitSlop={8} accessibilityRole="button">
                    <Text variant="small" weight="medium" tone="primary">
                      Change
                    </Text>
                  </Pressable>
                </Card>
              ) : null}

              <ProductSearchBar
                value={productQuery}
                onChangeText={setProductQuery}
                placeholder="Search products, SKU, or category"
                onFilterPress={() => setCategoryModalOpen(true)}
                filterActive={category !== "all"}
              />

              <CategoryPickerModal
                visible={categoryModalOpen}
                categories={categories}
                value={category}
                onChange={setCategory}
                onClose={() => setCategoryModalOpen(false)}
              />

              {!loading ? (
                <Text className="mt-3 text-[12px] text-muted-foreground">
                  {filteredProducts.length} {filteredProducts.length === 1 ? "product" : "products"}
                </Text>
              ) : null}

              {loading ? (
                <ProductGridSkeleton />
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
                    <Text
                      tone={error ? "danger" : "muted"}
                      className="mt-8 text-center"
                    >
                      {error
                        ? error
                        : category !== "all" || productQuery.trim()
                          ? "No products found. Try adjusting your search or category filter."
                          : "No products available."}
                    </Text>
                  }
                  renderItem={({ item }) => {
                    if (!item) return <View className="flex-1" />;
                    const inCart =
                      cart.items.find((i) => i.productId === item.id)?.quantity ?? 0;
                    return (
                      <ProductCard
                        product={item}
                        showFavorite={false}
                        hideQuantityControls
                        inCart={inCart}
                        onIncrement={() => {
                          if (inCart > 0) {
                            cart.removeItem(item.id);
                            return;
                          }
                          cart.addItem(item, 1);
                        }}
                        onDecrement={() =>
                          cart.setQuantity(item.id, Math.max(0, inCart - 1))
                        }
                        onInfo={() => setDetailProduct(item)}
                      />
                    );
                  }}
                />
              )}
            </View>

            <StepBottomNav
              onBack={() => setStep("customer")}
              onContinue={() => setStep("cart")}
              continueLabel={
                cart.items.length > 0 ? `Continue (${cart.totalQuantity})` : "Continue"
              }
              continueDisabled={cart.items.length === 0}
              error={error}
            />
          </View>
        ) : null}

        {step === "cart" ? (
          <View className="flex-1">
            <FlatList
              className="flex-1 px-6 pt-4"
              data={cart.items}
              keyExtractor={(i) => i.productId}
              contentContainerStyle={{ paddingBottom: 16 }}
              ListEmptyComponent={
                <View className="mt-12 items-center">
                  <Text tone="muted">Your cart is empty.</Text>
                  <Pressable
                    onPress={() => setStep("products")}
                    className="mt-4"
                    hitSlop={8}
                  >
                    <Text weight="medium" tone="primary">
                      Browse products
                    </Text>
                  </Pressable>
                </View>
              }
              renderItem={({ item }) => (
                <Card className="mb-2">
                  <View className="flex-row items-center justify-between gap-3">
                    <ProductImage
                      source={imageFor(item.productId)}
                      className="h-14 w-14 rounded-lg border border-border"
                      iconSize={18}
                    />
                    <View className="flex-1">
                      <Text weight="semibold">{item.productName}</Text>
                      <Text variant="small" tone="muted" className="mt-0.5">
                        PHP {item.unitPrice.toLocaleString()} × {item.quantity}
                      </Text>
                      <Text weight="semibold" tone="primary" className="mt-1">
                        PHP {item.subtotal.toLocaleString()}
                      </Text>
                    </View>
                    <Pressable
                      onPress={() => cart.removeItem(item.productId)}
                      hitSlop={8}
                      accessibilityRole="button"
                      accessibilityLabel="Remove item"
                    >
                      <Trash2 size={18} color={colors.error} />
                    </Pressable>
                  </View>
                  <View className="mt-3 w-36">
                    <QuantitySelector
                      value={item.quantity}
                      onChange={(v) => cart.setQuantity(item.productId, v)}
                    />
                  </View>
                </Card>
              )}
            />
            <View className="border-t border-border bg-transparent px-6 py-3">
              <View className="flex-row items-center justify-between">
                <Text tone="muted">Subtotal</Text>
                <Text weight="bold">PHP {cart.subtotal.toLocaleString()}</Text>
              </View>
            </View>
            <StepBottomNav
              continueLabel="Review order"
              onBack={() => setStep("products")}
              onContinue={() => setStep("review")}
              continueDisabled={cart.items.length === 0}
              className="border-t-0 pt-2"
            />
          </View>
        ) : null}

        {step === "review" ? (
          <View className="flex-1">
            <ScrollView className="flex-1 px-6 pt-4">
              <Card>
                <Text variant="label" tone="muted">
                  CUSTOMER
                </Text>
                <Text weight="semibold" className="mt-1">
                  {cart.customer?.fullName ?? "—"}
                </Text>
                <Text variant="small" tone="muted" className="mt-0.5">
                  {cart.customer?.contactNumber}
                </Text>
                <Text variant="small" tone="muted" className="mt-0.5">
                  {cart.customer?.address}
                </Text>
              </Card>

              <Card className="mt-4">
                <Text variant="label" tone="muted">
                  ITEMS
                </Text>
                {cart.items.map((item) => (
                  <View
                    key={item.productId}
                    className="mt-3 flex-row items-center justify-between gap-3"
                  >
                    <View className="flex-1">
                      <Text weight="medium">{item.productName}</Text>
                      <Text variant="small" tone="muted">
                        PHP {item.unitPrice.toLocaleString()} × {item.quantity}
                      </Text>
                    </View>
                    <Text weight="semibold">
                      PHP {item.subtotal.toLocaleString()}
                    </Text>
                  </View>
                ))}
                <View className="mt-4 border-t border-border pt-3">
                  <View className="flex-row items-center justify-between">
                    <Text tone="muted">Total quantity</Text>
                    <Text weight="semibold">{cart.totalQuantity}</Text>
                  </View>
                  <View className="mt-1 flex-row items-center justify-between">
                    <Text weight="semibold">Total</Text>
                    <Text variant="h3" weight="bold" tone="primary">
                      PHP {cart.subtotal.toLocaleString()}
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
                  placeholder="Delivery notes..."
                />
              </View>

              {error ? (
                <View className="mt-4 flex-row items-start gap-2.5 rounded-md border border-danger/30 bg-danger/5 px-3 py-2.5">
                  <AlertCircle
                    size={14}
                    color={colors.error}
                    style={{ marginTop: 2 }}
                  />
                  <Text variant="small" tone="danger" className="flex-1">
                    {error}
                  </Text>
                </View>
              ) : null}
            </ScrollView>
            <View className="gap-3 px-6 py-4">
              <Button
                label="Confirm order"
                size="control"
                fullWidth
                loading={submitting}
                disabled={!cart.customer || cart.items.length === 0}
                onPress={() => setConfirmSubmit(true)}
              />
              <Button
                label="Discard"
                variant="outline"
                size="control"
                fullWidth
                onPress={() => {
                  cart.clear();
                  navigation.goBack();
                }}
              />
            </View>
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
        title="Submit booking?"
        description="Please confirm that the customer, products, and quantities are correct before creating this booking."
        confirmLabel={submitting ? "Submitting..." : "Submit Booking"}
        cancelLabel="Cancel"
        presentation="drawer"
        onConfirm={() => {
          if (submitting) return;
          setConfirmSubmit(false);
          Keyboard.dismiss();
          setTimeout(() => {
            void submitBooking();
          }, 280);
        }}
        onCancel={() => {
          if (!submitting) setConfirmSubmit(false);
        }}
      />
      <LoadingOverlay
        visible={submitting || confirmedReference !== null}
        message={submitting ? "Creating your booking..." : "Booking confirmed"}
        success={confirmedReference !== null}
        successMessage={confirmedReference ? `Booking ${confirmedReference} confirmed` : "Booking confirmed"}
        onSuccessComplete={() => {
          if (!confirmedReference) return;
          setConfirmedReference(null);
          navigation.goBack();
        }}
      />
    </SafeAreaView>
  );
}
