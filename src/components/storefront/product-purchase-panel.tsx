"use client";

import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Minus, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useCartStore } from "@/store/cart-store";
import { formatCurrency, cn } from "@/lib/utils";

type Variant = {
  id: string;
  sku: string;
  size: string | null;
  color: string | null;
  colorHex: string | null;
  stock: number;
  price: string;
  salePrice: string | null;
};

export function ProductPurchasePanel({
  productId,
  productName,
  productSlug,
  primaryImage,
  variants,
}: {
  productId: string;
  productName: string;
  productSlug: string;
  primaryImage: string | null;
  variants: Variant[];
}) {
  const addItem = useCartStore((state) => state.addItem);

  const colors = useMemo(
    () => Array.from(new Set(variants.map((v) => v.color).filter((c): c is string => !!c))),
    [variants]
  );
  const sizes = useMemo(
    () => Array.from(new Set(variants.map((v) => v.size).filter((s): s is string => !!s))),
    [variants]
  );

  const [selectedColor, setSelectedColor] = useState<string | undefined>(colors[0]);
  const [selectedSize, setSelectedSize] = useState<string | undefined>(undefined);
  const [quantity, setQuantity] = useState(1);

  const selectedVariant = variants.find(
    (v) => v.color === selectedColor && v.size === selectedSize
  );

  const priceSource = selectedVariant ?? variants[0];
  const price = Number(priceSource.price);
  const salePrice = priceSource.salePrice ? Number(priceSource.salePrice) : null;

  function sizeAvailableForColor(size: string) {
    return variants.some((v) => v.color === selectedColor && v.size === size && v.stock > 0);
  }

  function handleAddToCart() {
    if (!selectedVariant) {
      toast.error(sizes.length ? "Please select a size" : "Please select a color");
      return;
    }
    if (selectedVariant.stock < 1) {
      toast.error("This variant is out of stock");
      return;
    }

    addItem(
      {
        variantId: selectedVariant.id,
        productId,
        productName,
        productSlug,
        image: primaryImage,
        color: selectedVariant.color ?? "",
        size: selectedVariant.size ?? "",
        sku: selectedVariant.sku,
        price: Number(selectedVariant.price),
        salePrice: selectedVariant.salePrice ? Number(selectedVariant.salePrice) : null,
        stock: selectedVariant.stock,
      },
      quantity
    );
    toast.success("Added to cart");
    setQuantity(1);
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-neutral-900">{productName}</h1>
        <p className="mt-2 text-lg">
          {salePrice && (
            <span className="mr-2 text-neutral-400 line-through">{formatCurrency(price)}</span>
          )}
          <span className={salePrice ? "font-medium text-red-600" : "text-neutral-900"}>
            {formatCurrency(salePrice ?? price)}
          </span>
        </p>
      </div>

      {colors.length > 0 && (
        <div>
          <span className="text-sm font-medium text-neutral-900">
            Color{selectedColor ? `: ${selectedColor}` : ""}
          </span>
          <div className="mt-2 flex flex-wrap gap-2">
            {colors.map((color) => {
              const swatchHex = variants.find((v) => v.color === color)?.colorHex;
              return (
                <button
                  key={color}
                  type="button"
                  onClick={() => {
                    setSelectedColor(color);
                    setSelectedSize(undefined);
                  }}
                  title={color}
                  className={cn(
                    "h-9 w-9 rounded-full border-2 transition-all",
                    selectedColor === color
                      ? "border-neutral-900"
                      : "border-transparent ring-1 ring-neutral-200"
                  )}
                  style={swatchHex ? { backgroundColor: swatchHex } : undefined}
                >
                  {!swatchHex && <span className="sr-only">{color}</span>}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {sizes.length > 0 && (
        <div>
          <span className="text-sm font-medium text-neutral-900">Size</span>
          <div className="mt-2 flex flex-wrap gap-2">
            {sizes.map((size) => {
              const available = sizeAvailableForColor(size);
              return (
                <button
                  key={size}
                  type="button"
                  disabled={!available}
                  onClick={() => setSelectedSize(size)}
                  className={cn(
                    "min-w-11 rounded-md border px-3 py-2 text-sm font-medium transition-colors",
                    selectedSize === size
                      ? "border-neutral-900 bg-neutral-900 text-white"
                      : available
                        ? "border-neutral-300 text-neutral-700 hover:border-neutral-900"
                        : "cursor-not-allowed border-neutral-200 text-neutral-300 line-through"
                  )}
                >
                  {size}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {selectedVariant && (
        <p className="text-sm text-neutral-500">
          {selectedVariant.stock > 10
            ? "In stock"
            : selectedVariant.stock > 0
              ? `Only ${selectedVariant.stock} left`
              : "Out of stock"}
        </p>
      )}

      <div className="flex items-center gap-4">
        <div className="flex items-center rounded-md border border-neutral-300">
          <button
            type="button"
            className="p-2.5 text-neutral-600 hover:text-neutral-900"
            onClick={() => setQuantity((q) => Math.max(1, q - 1))}
            aria-label="Decrease quantity"
          >
            <Minus className="h-3.5 w-3.5" />
          </button>
          <span className="w-8 text-center text-sm">{quantity}</span>
          <button
            type="button"
            className="p-2.5 text-neutral-600 hover:text-neutral-900"
            onClick={() =>
              setQuantity((q) => Math.min(selectedVariant?.stock ?? 99, q + 1))
            }
            aria-label="Increase quantity"
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
        </div>
        <Button
          type="button"
          className="flex-1"
          onClick={handleAddToCart}
          disabled={!!selectedVariant && selectedVariant.stock < 1}
        >
          Add to cart
        </Button>
      </div>
    </div>
  );
}
