"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { checkoutSchema, type CheckoutInput } from "@/lib/validations/checkout";
import { placeOrder } from "@/lib/actions/orders";
import { useCartStore } from "@/store/cart-store";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { formatCurrency } from "@/lib/utils";
import { DELIVERY_CHARGE } from "@/lib/constants";

export function CheckoutForm({ defaultName }: { defaultName: string }) {
  const router = useRouter();
  const items = useCartStore((state) => state.items);
  const subtotal = useCartStore((state) => state.subtotal());
  const clearCart = useCartStore((state) => state.clearCart);
  const [isPending, startTransition] = useTransition();
  const [mounted, setMounted] = useState(false);

  useEffect(() => setMounted(true), []);

  useEffect(() => {
    if (mounted && items.length === 0) {
      router.push("/cart");
    }
  }, [mounted, items.length, router]);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<CheckoutInput>({
    resolver: zodResolver(checkoutSchema),
    defaultValues: { fullName: defaultName, phone: "", address: "", city: "", note: "" },
  });

  function onSubmit(data: CheckoutInput) {
    startTransition(async () => {
      const result = await placeOrder({
        ...data,
        items: items.map((item) => ({ variantId: item.variantId, quantity: item.quantity })),
      });

      if (result.success) {
        clearCart();
        router.push(`/order-confirmation/${result.orderNumber}`);
      } else {
        toast.error(result.error);
      }
    });
  }

  if (!mounted || items.length === 0) {
    return <div className="mt-6" />;
  }

  const total = subtotal + DELIVERY_CHARGE;

  return (
    <div className="mt-6 grid grid-cols-1 gap-10 lg:grid-cols-[1fr_320px]">
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
        <div className="space-y-2">
          <Label htmlFor="fullName">Full name</Label>
          <Input id="fullName" {...register("fullName")} />
          {errors.fullName && <p className="text-sm text-red-600">{errors.fullName.message}</p>}
        </div>

        <div className="space-y-2">
          <Label htmlFor="phone">Phone</Label>
          <Input id="phone" type="tel" {...register("phone")} placeholder="e.g. 01XXXXXXXXX" />
          {errors.phone && <p className="text-sm text-red-600">{errors.phone.message}</p>}
        </div>

        <div className="space-y-2">
          <Label htmlFor="address">Address</Label>
          <Textarea id="address" rows={3} {...register("address")} />
          {errors.address && <p className="text-sm text-red-600">{errors.address.message}</p>}
        </div>

        <div className="space-y-2">
          <Label htmlFor="city">City</Label>
          <Input id="city" {...register("city")} />
          {errors.city && <p className="text-sm text-red-600">{errors.city.message}</p>}
        </div>

        <div className="space-y-2">
          <Label htmlFor="note">Delivery notes (optional)</Label>
          <Textarea id="note" rows={2} {...register("note")} placeholder="Landmark, preferred time, etc." />
        </div>

        <Button type="submit" className="w-full" disabled={isPending}>
          {isPending ? "Placing order..." : `Place order — ${formatCurrency(total)}`}
        </Button>
        <p className="text-center text-xs text-neutral-400">
          Cash on delivery. You&apos;ll pay when your order arrives.
        </p>
      </form>

      <div className="h-fit space-y-4 rounded-lg border border-neutral-200 p-6">
        <h2 className="text-sm font-semibold text-neutral-900">Order summary</h2>
        <ul className="space-y-3">
          {items.map((item) => (
            <li key={item.variantId} className="flex justify-between text-sm">
              <span className="text-neutral-600">
                {item.productName} ({item.color}/{item.size}) × {item.quantity}
              </span>
              <span className="font-medium text-neutral-900">
                {formatCurrency((item.salePrice ?? item.price) * item.quantity)}
              </span>
            </li>
          ))}
        </ul>
        <div className="space-y-2 border-t border-neutral-200 pt-4">
          <div className="flex justify-between text-sm text-neutral-600">
            <span>Subtotal</span>
            <span>{formatCurrency(subtotal)}</span>
          </div>
          <div className="flex justify-between text-sm text-neutral-600">
            <span>Delivery</span>
            <span>{formatCurrency(DELIVERY_CHARGE)}</span>
          </div>
          <div className="flex justify-between border-t border-neutral-200 pt-2 text-base font-semibold text-neutral-900">
            <span>Total</span>
            <span>{formatCurrency(total)}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
