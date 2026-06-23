"use server";

import { headers } from "next/headers";
import { and, eq, gte, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import { auth } from "@/lib/auth";
import { productVariants } from "@/db/schema/catalog";
import { orders, orderItems } from "@/db/schema/orders";
import { placeOrderSchema } from "@/lib/validations/checkout";
import { generateOrderNumber } from "@/lib/order-number";
import { DELIVERY_CHARGE } from "@/lib/constants";
import { sendOrderConfirmationEmail } from "@/lib/email";

export type PlaceOrderResult =
  | { success: true; orderNumber: string }
  | { success: false; error: string };

export async function placeOrder(input: unknown): Promise<PlaceOrderResult> {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) {
    return { success: false, error: "Please sign in to place an order" };
  }

  const parsed = placeOrderSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? "Invalid order details" };
  }

  const variantIds = parsed.data.items.map((i) => i.variantId);
  const variantRows = await db.query.productVariants.findMany({
    where: inArray(productVariants.id, variantIds),
    with: { product: true },
  });

  if (variantRows.length !== variantIds.length) {
    return { success: false, error: "One or more items in your cart are no longer available" };
  }

  // Recompute everything from current DB state — client-sent prices or
  // totals are never trusted, since they could be stale (price changed
  // since add-to-cart) or tampered with.
  const lineItems = parsed.data.items.map((item) => {
    const variant = variantRows.find((v) => v.id === item.variantId)!;
    const effectivePrice = Number(variant.salePrice ?? variant.price);
    return {
      variant,
      quantity: item.quantity,
      unitPrice: effectivePrice,
      lineSubtotal: effectivePrice * item.quantity,
    };
  });

  const outOfStock = lineItems.find((line) => line.variant.stock < line.quantity);
  if (outOfStock) {
    return {
      success: false,
      error: `${outOfStock.variant.product.name} (${outOfStock.variant.color}/${outOfStock.variant.size}) only has ${outOfStock.variant.stock} left — please update your cart.`,
    };
  }

  const subtotal = lineItems.reduce((sum, line) => sum + line.lineSubtotal, 0);
  const total = subtotal + DELIVERY_CHARGE;
  const orderNumber = generateOrderNumber();

  try {
    await db.transaction(async (tx) => {
      // Decrement stock with a `stock >= quantity` guard in the WHERE
      // clause — if two checkouts race for the last unit, the second
      // update affects 0 rows and we know to abort, rather than letting
      // stock go negative.
      for (const line of lineItems) {
        const updated = await tx
          .update(productVariants)
          .set({ stock: sql`${productVariants.stock} - ${line.quantity}` })
          .where(and(eq(productVariants.id, line.variant.id), gte(productVariants.stock, line.quantity)))
          .returning({ id: productVariants.id });

        if (updated.length === 0) {
          throw new Error("STOCK_CONFLICT");
        }
      }

      const [order] = await tx
        .insert(orders)
        .values({
          orderNumber,
          userId: session.user.id,
          subtotal: String(subtotal),
          deliveryCharge: String(DELIVERY_CHARGE),
          total: String(total),
          paymentMethod: "cod",
          paymentStatus: "pending",
          status: "pending",
          customerName: parsed.data.fullName,
          customerPhone: parsed.data.phone,
          address: parsed.data.address,
          city: parsed.data.city,
          note: parsed.data.note || null,
        })
        .returning();

      await tx.insert(orderItems).values(
        lineItems.map((line) => ({
          orderId: order.id,
          productVariantId: line.variant.id,
          productName: line.variant.product.name,
          sku: line.variant.sku,
          size: line.variant.size,
          color: line.variant.color,
          quantity: line.quantity,
          price: String(line.unitPrice),
          subtotal: String(line.lineSubtotal),
        }))
      );
    });
  } catch (err) {
    if (err instanceof Error && err.message === "STOCK_CONFLICT") {
      return {
        success: false,
        error: "Someone just bought the last of an item in your cart — please review your cart and try again.",
      };
    }
    const code = (err as { code?: string }).code;
    if (code === "23505") {
      return { success: false, error: "Please try placing your order again." };
    }
    console.error("placeOrder failed:", err);
    return { success: false, error: "Something went wrong placing your order. Please try again." };
  }

  // Email is a nice-to-have layered on top of an order that has already
  // committed successfully — never let a failure here look like a failed
  // checkout to the customer.
  try {
    await sendOrderConfirmationEmail({
      email: session.user.email,
      orderNumber,
      items: lineItems.map((line) => ({
        productName: line.variant.product.name,
        color: line.variant.color,
        size: line.variant.size,
        quantity: line.quantity,
        subtotal: String(line.lineSubtotal),
      })),
      subtotal: String(subtotal),
      deliveryCharge: String(DELIVERY_CHARGE),
      total: String(total),
      address: parsed.data.address,
      city: parsed.data.city,
    });
  } catch (err) {
    console.error("sendOrderConfirmationEmail failed:", err);
  }

  return { success: true, orderNumber };
}
