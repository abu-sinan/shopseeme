"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence } from "framer-motion";
import { ShoppingBag } from "lucide-react";
import { useCartStore } from "@/store/cart-store";
import { CartLineItem } from "@/components/storefront/cart-line-item";
import { Button } from "@/components/ui/button";
import { formatCurrency } from "@/lib/utils";
import { DELIVERY_CHARGE } from "@/lib/constants";

export default function CartPage() {
  const router = useRouter();
  const items = useCartStore((state) => state.items);
  const subtotal = useCartStore((state) => state.subtotal());

  // The cart store persists to localStorage, which doesn't exist during
  // server rendering — without this guard, the page would briefly render
  // "empty cart" on first paint before hydrating with the real contents.
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  if (!mounted) {
    return <div className="mx-auto max-w-5xl px-4 py-16 sm:px-6 lg:px-8" />;
  }

  if (items.length === 0) {
    return (
      <div className="mx-auto flex max-w-5xl flex-col items-center px-4 py-24 text-center sm:px-6 lg:px-8">
        <ShoppingBag className="h-10 w-10 text-neutral-300" />
        <h1 className="mt-4 text-xl font-semibold text-neutral-900">Your cart is empty</h1>
        <p className="mt-2 text-sm text-neutral-500">Find something you&apos;ll love.</p>
        <Link href="/" className="mt-6">
          <Button>Continue shopping</Button>
        </Link>
      </div>
    );
  }

  const total = subtotal + DELIVERY_CHARGE;

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
      <h1 className="text-2xl font-semibold tracking-tight text-neutral-900">Your cart</h1>

      <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-[1fr_300px]">
        <div>
          <AnimatePresence initial={false}>
            {items.map((item) => (
              <CartLineItem key={item.variantId} item={item} />
            ))}
          </AnimatePresence>
        </div>

        <div className="h-fit space-y-4 rounded-lg border border-neutral-200 p-6">
          <div className="flex justify-between text-sm text-neutral-600">
            <span>Subtotal</span>
            <span>{formatCurrency(subtotal)}</span>
          </div>
          <div className="flex justify-between text-sm text-neutral-600">
            <span>Delivery</span>
            <span>{formatCurrency(DELIVERY_CHARGE)}</span>
          </div>
          <div className="flex justify-between border-t border-neutral-200 pt-4 text-base font-semibold text-neutral-900">
            <span>Total</span>
            <span>{formatCurrency(total)}</span>
          </div>
          <Button className="w-full" onClick={() => router.push("/checkout")}>
            Proceed to checkout
          </Button>
          <p className="text-center text-xs text-neutral-400">Cash on delivery</p>
        </div>
      </div>
    </div>
  );
}
