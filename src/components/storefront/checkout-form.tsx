"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { checkoutSchema, type CheckoutInput } from "@/lib/validations/checkout";
import { placeOrder } from "@/lib/actions/orders";
import { initiateSSLCommerzOrder } from "@/lib/actions/sslcommerz-payment";
import { useCartStore } from "@/store/cart-store";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { formatCurrency } from "@/lib/utils";
import { DELIVERY_CHARGE } from "@/lib/constants";

// Show SSLCommerz unless explicitly disabled with NEXT_PUBLIC_SSL_ENABLED=false.
// Default is ON so the option appears without needing to set the env var.
const SSL_ENABLED = process.env.NEXT_PUBLIC_SSL_ENABLED !== "false";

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
    watch,
    setValue,
    formState: { errors },
  } = useForm<CheckoutInput>({
    resolver: zodResolver(checkoutSchema),
    defaultValues: {
      fullName: defaultName,
      phone: "",
      address: "",
      city: "",
      note: "",
      paymentMethod: "cod",
    },
  });

  const paymentMethod = watch("paymentMethod");

  function onSubmit(data: CheckoutInput) {
    startTransition(async () => {
      const cartItems = items.map((item) => ({
        variantId: item.variantId,
        quantity: item.quantity,
      }));

      if (data.paymentMethod === "sslcommerz") {
        const result = await initiateSSLCommerzOrder({ ...data, items: cartItems });
        if (result.success) {
          clearCart();
          // Redirect to SSLCommerz gateway
          window.location.href = result.gatewayUrl;
        } else {
          toast.error(result.error);
        }
      } else {
        const result = await placeOrder({ ...data, items: cartItems });
        if (result.success) {
          clearCart();
          router.push(`/order-confirmation/${result.orderNumber}`);
        } else {
          toast.error(result.error);
        }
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

        <div className="space-y-3">
          <Label>Payment method</Label>
          <div className="space-y-2">
            <label className="flex cursor-pointer items-center gap-3 rounded-lg border border-neutral-200 p-3 hover:bg-neutral-50 has-[:checked]:border-neutral-900">
              <input
                type="radio"
                value="cod"
                {...register("paymentMethod")}
                className="h-4 w-4 accent-neutral-900"
              />
              <div>
                <p className="text-sm font-medium text-neutral-900">Cash on delivery</p>
                <p className="text-xs text-neutral-500">Pay when your order arrives.</p>
              </div>
            </label>

            {SSL_ENABLED && (
              <label className="flex cursor-pointer items-center gap-3 rounded-lg border border-neutral-200 p-3 hover:bg-neutral-50 has-[:checked]:border-neutral-900">
                <input
                  type="radio"
                  value="sslcommerz"
                  {...register("paymentMethod")}
                  className="h-4 w-4 accent-neutral-900"
                />
                <div>
                  <p className="text-sm font-medium text-neutral-900">Card / Mobile banking</p>
                  <p className="text-xs text-neutral-500">
                    Visa, Mastercard, bKash, Nagad and more via SSLCommerz.
                  </p>
                </div>
              </label>
            )}
          </div>
        </div>

        <Button type="submit" className="w-full" disabled={isPending}>
          {isPending
            ? paymentMethod === "sslcommerz"
              ? "Redirecting to payment..."
              : "Placing order..."
            : paymentMethod === "sslcommerz"
              ? `Pay ${formatCurrency(total)}`
              : `Place order — ${formatCurrency(total)}`}
        </Button>
        {paymentMethod === "cod" && (
          <p className="text-center text-xs text-neutral-400">
            Cash on delivery. You&apos;ll pay when your order arrives.
          </p>
        )}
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
