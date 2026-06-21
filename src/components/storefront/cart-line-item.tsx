"use client";

import Image from "next/image";
import Link from "next/link";
import { motion } from "framer-motion";
import { Minus, Plus, X } from "lucide-react";
import { useCartStore, type CartItem } from "@/store/cart-store";
import { formatCurrency } from "@/lib/utils";

export function CartLineItem({ item }: { item: CartItem }) {
  const updateQuantity = useCartStore((state) => state.updateQuantity);
  const removeItem = useCartStore((state) => state.removeItem);

  const effectivePrice = item.salePrice ?? item.price;

  return (
    <motion.div
      layout
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, height: 0 }}
      transition={{ duration: 0.2 }}
      className="flex gap-4 border-b border-neutral-200 py-5"
    >
      <Link
        href={`/product/${item.productSlug}`}
        className="relative h-24 w-20 shrink-0 overflow-hidden rounded-md bg-neutral-100"
      >
        {item.image && (
          <Image src={item.image} alt={item.productName} fill className="object-cover" sizes="80px" />
        )}
      </Link>

      <div className="flex flex-1 flex-col justify-between">
        <div className="flex items-start justify-between gap-4">
          <div>
            <Link
              href={`/product/${item.productSlug}`}
              className="text-sm font-medium text-neutral-900 hover:underline"
            >
              {item.productName}
            </Link>
            <p className="mt-1 text-xs text-neutral-500">
              {item.color} / {item.size}
            </p>
          </div>
          <button
            type="button"
            onClick={() => removeItem(item.variantId)}
            className="text-neutral-400 hover:text-neutral-900"
            aria-label="Remove item"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex items-end justify-between">
          <div className="flex items-center rounded-md border border-neutral-300">
            <button
              type="button"
              className="p-2 text-neutral-600 hover:text-neutral-900"
              onClick={() => updateQuantity(item.variantId, item.quantity - 1)}
              aria-label="Decrease quantity"
            >
              <Minus className="h-3 w-3" />
            </button>
            <span className="w-7 text-center text-sm">{item.quantity}</span>
            <button
              type="button"
              className="p-2 text-neutral-600 hover:text-neutral-900"
              onClick={() => updateQuantity(item.variantId, item.quantity + 1)}
              disabled={item.quantity >= item.stock}
              aria-label="Increase quantity"
            >
              <Plus className="h-3 w-3" />
            </button>
          </div>
          <p className="text-sm font-medium text-neutral-900">
            {formatCurrency(effectivePrice * item.quantity)}
          </p>
        </div>
      </div>
    </motion.div>
  );
}
