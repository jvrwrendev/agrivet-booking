import { colors } from "@/theme";
import React, { useState } from "react";
import { View } from "react-native";
import { ShoppingCart } from "lucide-react-native";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Text } from "@/components/ui/text";
import { QuantitySelector } from "@/components/shared/quantity-selector";
import { ProductImage } from "@/components/shared/product-image";
import { BottomSheet } from "@/components/shared/bottom-sheet";
import type { Product } from "@/types/product";

interface ProductDetailsSheetProps {
  product: Product | null;
  inCart: number;
  onClose: () => void;
  onAdd: (product: Product, quantity: number) => void;
}

function SpecRow({ label, value }: { label: string; value: string }) {
  return (
    <View className="flex-row items-start justify-between gap-4 border-b border-border/60 py-3 last:border-b-0">
      <Text className="text-[14px] text-muted-foreground">{label}</Text>
      <Text weight="medium" className="flex-1 text-right text-[14px] text-foreground">
        {value}
      </Text>
    </View>
  );
}

function SheetContent({
  product,
  inCart,
  onClose,
  onAdd,
}: {
  product: Product;
  inCart: number;
  onClose: () => void;
  onAdd: (product: Product, quantity: number) => void;
}) {
  const [qty, setQty] = useState(1);
  const stock = product.stockQuantity;
  const outOfStock = stock <= 0;
  const insufficientStock = stock > 0 && inCart + qty > stock;

  const stockLabel = outOfStock ? `Out of stock (${stock})` : `${stock} in stock`;
  const stockTone = outOfStock ? "danger" : insufficientStock ? "warning" : "success";
  const stockHint = outOfStock
    ? `Available stock is ${stock}. You can still place an order.`
    : insufficientStock
      ? `Only ${stock} currently available (${inCart} already in cart). You can still place an order.`
      : null;

  return (
    <View className="pb-2">
      <ProductImage
        source={product.image}
        className="h-44 w-full rounded-2xl border border-border bg-secondary/20"
        iconSize={40}
      />

      <Text weight="semibold" className="mt-4 text-[20px] leading-7 text-foreground">
        {product.name}
      </Text>
      <Text className="mt-1 text-[14px] leading-5 text-muted-foreground">
        {product.sku} • {product.categoryName}
      </Text>

      <View className="mt-3 flex-row items-end gap-1.5">
        <Text weight="bold" className="text-[24px] text-primary">
          PHP {product.sellingPrice.toLocaleString()}
        </Text>
        <Text className="mb-1 text-[14px] text-muted-foreground">/ {product.unit}</Text>
      </View>

      <View className="mt-3 flex-row flex-wrap items-center gap-2">
        <Badge label={stockLabel} tone={stockTone} />
        {inCart > 0 ? <Badge label={`${inCart} in cart`} tone="primary" variant="solid" /> : null}
        <Badge label={product.brand} tone="muted" />
      </View>

      <Text className="mt-4 text-[14px] leading-6 text-muted-foreground">
        {product.description}
      </Text>

      <View className="mt-4 rounded-2xl border border-border bg-white px-4 py-1">
        <SpecRow label="Category" value={product.categoryName} />
        <SpecRow label="Brand" value={product.brand} />
        <SpecRow label="Supplier" value={product.supplier} />
        <SpecRow label="Unit" value={product.unit} />
        <SpecRow label="Minimum stock" value={`${product.minimumStockLevel}`} />
        <SpecRow label="Available stock" value={`${stock}`} />
      </View>

      <View className="mt-5 border-t border-border pt-4">
        <Text weight="semibold" className="mb-2 text-[16px] text-foreground">
          Add to cart
        </Text>
        {stockHint ? (
          <Text className={`text-[14px] ${outOfStock ? "text-danger" : "text-warning"}`}>
            {stockHint}
          </Text>
        ) : null}
        <QuantitySelector
          value={qty}
          onChange={setQty}
          max={999999}
          disabled={false}
          className="mt-3 w-full"
        />
        <Button
          label={qty > 1 ? `Add ${qty} to cart` : "Add to cart"}
          size="control"
          fullWidth
          leftIcon={<ShoppingCart size={18} color={colors.white} />}
          disabled={qty <= 0}
          className="mt-4"
          onPress={() => onAdd(product, qty)}
        />
        <Button
          label="Close"
          variant="outline"
          size="control"
          fullWidth
          className="mt-3"
          onPress={onClose}
        />
      </View>
    </View>
  );
}

export function ProductDetailsSheet({
  product,
  inCart,
  onClose,
  onAdd,
}: ProductDetailsSheetProps) {
  return (
    <BottomSheet
      visible={product !== null}
      onClose={onClose}
      title="Product details"
      description="Review product information and add it to your cart."
      expandable
    >
      {product ? (
        <SheetContent
          key={product.id}
          product={product}
          inCart={inCart}
          onClose={onClose}
          onAdd={onAdd}
        />
      ) : null}
    </BottomSheet>
  );
}
