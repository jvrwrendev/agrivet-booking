import { useEffect, useMemo, useState } from "react";
import { Minus, Plus, Search, Trash2, Package, ShoppingCart } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { formatCurrency } from "@/lib/utils";
import { listProducts } from "@/features/products/services/products.service";
import { toProduct } from "@/features/products/services/products.service";
import type { Product } from "@/types/product";

export interface EditableOrderItem {
  productId: string;
  productName: string;
  sku: string;
  quantity: number;
  unitPrice: number;
}

interface EditOrderDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  reference: string;
  initialItems: EditableOrderItem[];
  currentDiscount: number;
  onSave: (payload: { items: { productId: string; quantity: number }[] }) => Promise<void>;
}

type CatalogState = {
  loading: boolean;
  error: string | null;
  products: Product[];
};

export function EditOrderDialog({
  open,
  onOpenChange,
  reference,
  initialItems,
  currentDiscount,
  onSave,
}: EditOrderDialogProps) {
  const [items, setItems] = useState<EditableOrderItem[]>(initialItems);
  const [search, setSearch] = useState("");
  const [catalog, setCatalog] = useState<CatalogState>({ loading: false, error: null, products: [] });
  const [saving, setSaving] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setItems(initialItems.map((i) => ({ ...i })));
    setSearch("");
    setSaveError(null);
    setConfirmOpen(false);
  }, [open, initialItems]);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      setCatalog((c) => ({ ...c, loading: true, error: null }));
      try {
        const res = await listProducts({
          page: 1,
          pageSize: 30,
          search: search.trim() || undefined,
          status: "active",
          sortBy: "name",
          sortOrder: "asc",
        });
        if (cancelled) return;
        setCatalog({ loading: false, error: null, products: res.products.map(toProduct) });
      } catch (err) {
        if (cancelled) return;
        const message = err instanceof Error ? err.message : "Could not load products.";
        setCatalog({ loading: false, error: message, products: [] });
      }
    }, search.trim() ? 250 : 0);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [open, search]);

  const subtotal = useMemo(
    () => items.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0),
    [items],
  );
  const effectiveDiscount = Math.min(Math.max(0, currentDiscount), subtotal);
  const discountAdjusted = currentDiscount > subtotal && currentDiscount > 0;
  const total = Math.max(0, subtotal - effectiveDiscount);

  const hasInvalidItems = items.some((i) => !i.productId);
  const canSave = items.length > 0 && items.every((i) => i.quantity > 0) && !hasInvalidItems && !saving;

  const addProduct = (product: Product) => {
    setItems((prev) => {
      const idx = prev.findIndex((i) => i.productId === product.id);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], quantity: next[idx].quantity + 1 };
        return next;
      }
      return [
        ...prev,
        {
          productId: product.id,
          productName: product.name,
          sku: product.sku,
          quantity: 1,
          unitPrice: product.sellingPrice,
        },
      ];
    });
  };

  const setQty = (productId: string, qty: number) => {
    if (!Number.isFinite(qty)) return;
    const nextQty = Math.max(1, Math.floor(qty));
    setItems((prev) => prev.map((i) => (i.productId === productId ? { ...i, quantity: nextQty } : i)));
  };

  const removeItem = (productId: string) => {
    setItems((prev) => prev.filter((i) => i.productId !== productId));
  };

  const handleSave = async () => {
    setSaveError(null);
    if (items.length === 0) {
      setSaveError("Add at least one product before saving.");
      return;
    }
    setSaving(true);
    try {
      await onSave({ items: items.map((i) => ({ productId: i.productId, quantity: i.quantity })) });
      setConfirmOpen(false);
      onOpenChange(false);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Could not save order changes.";
      setSaveError(message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <Dialog open={open} onOpenChange={(v) => { if (!saving) onOpenChange(v); }}>
        <DialogContent className="max-h-[92vh] overflow-hidden p-0 sm:max-w-5xl">
          <div className="flex max-h-[92vh] flex-col">
            <DialogHeader className="border-b px-6 py-5">
              <DialogTitle className="flex items-center gap-2 text-xl">
                <ShoppingCart className="h-5 w-5 text-primary" aria-hidden />
                Edit Order
              </DialogTitle>
              <DialogDescription>
                Update products and quantities for <span className="font-medium text-foreground">{reference}</span>. Changes are saved only after confirmation.
              </DialogDescription>
            </DialogHeader>

            <div className="grid min-h-0 flex-1 gap-0 lg:grid-cols-[1.1fr_0.9fr]">
              <div className="min-h-0 border-b p-5 lg:border-b-0 lg:border-r">
                <div className="mb-4">
                  <p className="text-sm font-medium text-foreground">Product catalog</p>
                  <p className="text-xs text-muted-foreground">Search and add products. Products with zero or negative inventory can still be ordered.</p>
                </div>
                <div className="relative mb-4">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
                  <Input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search products by name or SKU..."
                    className="pl-9"
                    aria-label="Search products"
                  />
                </div>
                <ScrollArea className="h-[340px] rounded-lg border">
                  <div className="divide-y">
                    {catalog.loading && <div className="p-4 text-sm text-muted-foreground">Loading products...</div>}
                    {!catalog.loading && catalog.error && <div className="p-4 text-sm text-destructive" role="alert">{catalog.error}</div>}
                    {!catalog.loading && !catalog.error && catalog.products.length === 0 && (
                      <div className="p-8 text-center text-sm text-muted-foreground">No products found.</div>
                    )}
                    {!catalog.loading && !catalog.error && catalog.products.map((product) => {
                      const inOrder = items.find((i) => i.productId === product.id);
                      const stockLabel = product.stockQuantity <= 0 ? "Out of stock" : `Stock: ${product.stockQuantity}`;
                      return (
                        <div key={product.id} className="flex items-center gap-3 p-3">
                          <div className="h-10 w-10 shrink-0 overflow-hidden rounded-md border bg-muted/40">
                            {product.image ? (
                              <img src={product.image} alt="" className="h-full w-full object-cover" loading="lazy" />
                            ) : (
                              <div className="flex h-full w-full items-center justify-center text-muted-foreground"><Package className="h-4 w-4" aria-hidden /></div>
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-medium text-foreground">{product.name}</p>
                            <p className="truncate text-xs text-muted-foreground">
                              {product.sku || "No SKU"} · {formatCurrency(product.sellingPrice)} · <span className={product.stockQuantity <= 0 ? "text-amber-700" : ""}>{stockLabel}</span>
                            </p>
                          </div>
                          <Button type="button" size="sm" variant={inOrder ? "secondary" : "outline"} onClick={() => addProduct(product)}>
                            {inOrder ? "Add another" : "Add"}
                          </Button>
                        </div>
                      );
                    })}
                  </div>
                </ScrollArea>
              </div>

              <div className="min-h-0 p-5">
                <div className="mb-4 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-medium text-foreground">Order items</p>
                    <p className="text-xs text-muted-foreground">Adjust quantities or remove products.</p>
                  </div>
                  <span className="rounded-full bg-muted px-2.5 py-1 text-xs font-medium text-muted-foreground">{items.length} item(s)</span>
                </div>

                <ScrollArea className="h-[260px] rounded-lg border">
                  <div className="divide-y">
                    {items.length === 0 && (
                      <div className="p-8 text-center text-sm text-muted-foreground">No items in this order. Add products from the catalog.</div>
                    )}
                    {items.map((item) => (
                      <div key={item.productId} className="p-3">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium text-foreground">{item.productName}</p>
                            <p className="text-xs text-muted-foreground">{item.sku || "No SKU"} · {formatCurrency(item.unitPrice)} each</p>
                          </div>
                          <Button type="button" variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:text-destructive" onClick={() => removeItem(item.productId)} aria-label={`Remove ${item.productName}`}>
                            <Trash2 className="h-4 w-4" aria-hidden />
                          </Button>
                        </div>
                        <div className="mt-3 flex items-center justify-between gap-3">
                          <div className="flex items-center rounded-md border">
                            <Button type="button" variant="ghost" size="icon" className="h-8 w-8 rounded-none" onClick={() => setQty(item.productId, item.quantity - 1)} aria-label={`Decrease ${item.productName} quantity`}>
                              <Minus className="h-3.5 w-3.5" aria-hidden />
                            </Button>
                            <Input
                              type="number"
                              min={1}
                              value={item.quantity}
                              onChange={(e) => setQty(item.productId, Number(e.target.value))}
                              className="h-8 w-16 rounded-none border-x border-y-0 text-center [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                              aria-label={`${item.productName} quantity`}
                            />
                            <Button type="button" variant="ghost" size="icon" className="h-8 w-8 rounded-none" onClick={() => setQty(item.productId, item.quantity + 1)} aria-label={`Increase ${item.productName} quantity`}>
                              <Plus className="h-3.5 w-3.5" aria-hidden />
                            </Button>
                          </div>
                          <p className="text-sm font-medium tabular-nums text-foreground">{formatCurrency(item.quantity * item.unitPrice)}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </ScrollArea>

                <div className="mt-4 rounded-lg border bg-muted/20 p-4">
                  <p className="mb-3 text-sm font-medium text-foreground">Order summary</p>
                  <div className="space-y-2 text-sm">
                    <div className="flex items-center justify-between gap-3"><span className="text-muted-foreground">Subtotal</span><span className="tabular-nums">{formatCurrency(subtotal)}</span></div>
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-muted-foreground">Discount</span>
                      <span className="tabular-nums">-{formatCurrency(effectiveDiscount)}</span>
                    </div>
                    {discountAdjusted && (
                      <p className="text-xs text-amber-700">Discount will be capped to the new subtotal when saved.</p>
                    )}
                    <Separator />
                    <div className="flex items-center justify-between gap-3 font-medium text-foreground"><span>Total</span><span className="tabular-nums">{formatCurrency(total)}</span></div>
                  </div>
                </div>

                {hasInvalidItems && <p className="mt-3 text-sm text-amber-700" role="alert">Some items are missing a product reference and cannot be edited here.</p>}
                {saveError && <p className="mt-3 text-sm text-destructive" role="alert">{saveError}</p>}
              </div>
            </div>

            <DialogFooter className="border-t px-6 py-4">
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>Cancel</Button>
              <Button type="button" onClick={() => setConfirmOpen(true)} disabled={!canSave}>
                Save Changes
              </Button>
            </DialogFooter>
          </div>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={(v) => { if (!saving) setConfirmOpen(v); }}
        title="Save order changes?"
        description={`This will update ${reference}. Item quantities, totals, and order history will be updated immediately.`}
        confirmText={saving ? "Saving..." : "Save changes"}
        cancelText="Cancel"
        onConfirm={() => { if (!saving) void handleSave(); }}
      />
    </>
  );
}
