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
import { initiateSSLCommerzPayment } from "@/lib/sslcommerz";

export type InitiateSSLResult =
  | { success: true; gatewayUrl: string }
  | { success: false; error: string };

/**
 * Creates the order row (with stock decremented, exactly as COD does),
 * then starts an SSLCommerz session. If the session fails, the order is
 * cancelled and stock is restored — the customer never gets stuck with a
 * "pending" order that went nowhere.
 *
 * Stock decrement at order creation (not at payment confirmation) is the
 * deliberate choice here — the alternative (decrement at IPN) creates a
 * window where the same item can be sold multiple times, which is worse
 * than the occasional abandoned SSLCommerz session leaving stock
 * temporarily low until the cancel/fail handlers restock it.
 */
export async function initiateSSLCommerzOrder(input: unknown): Promise<InitiateSSLResult> {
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
      error: `${outOfStock.variant.product.name} (${outOfStock.variant.color}/${outOfStock.variant.size}) only has ${outOfStock.variant.stock} left.`,
    };
  }

  const subtotal = lineItems.reduce((sum, line) => sum + line.lineSubtotal, 0);
  const total = subtotal + DELIVERY_CHARGE;
  const orderNumber = generateOrderNumber();

  let orderId: string;
  try {
    await db.transaction(async (tx) => {
      for (const line of lineItems) {
        const updated = await tx
          .update(productVariants)
          .set({ stock: sql`${productVariants.stock} - ${line.quantity}` })
          .where(and(eq(productVariants.id, line.variant.id), gte(productVariants.stock, line.quantity)))
          .returning({ id: productVariants.id });
        if (updated.length === 0) throw new Error("STOCK_CONFLICT");
      }

      const [order] = await tx
        .insert(orders)
        .values({
          orderNumber,
          userId: session.user.id,
          subtotal: String(subtotal),
          deliveryCharge: String(DELIVERY_CHARGE),
          total: String(total),
          paymentMethod: "sslcommerz",
          paymentStatus: "pending",
          status: "pending",
          customerName: parsed.data.fullName,
          customerPhone: parsed.data.phone,
          address: parsed.data.address,
          city: parsed.data.city,
          note: parsed.data.note || null,
        })
        .returning();

      orderId = order.id;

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
      return { success: false, error: "Someone just bought the last of an item — please review your cart." };
    }
    console.error("initiateSSLCommerzOrder DB failed:", err);
    return { success: false, error: "Something went wrong. Please try again." };
  }

  const paymentResult = await initiateSSLCommerzPayment({
    orderNumber,
    totalAmount: total,
    customerName: parsed.data.fullName,
    customerEmail: session.user.email,
    customerPhone: parsed.data.phone,
    address: parsed.data.address,
    city: parsed.data.city,
  });

  if (!paymentResult.success) {
    // SSLCommerz init failed — cancel the order and restock so the
    // customer isn't left with a ghost pending order.
    const order = await db.query.orders.findFirst({
      where: eq(orders.id, orderId!),
      with: { items: true },
    });
    if (order) {
      await db.transaction(async (tx) => {
        for (const item of order.items) {
          if (item.productVariantId) {
            await tx
              .update(productVariants)
              .set({ stock: sql`${productVariants.stock} + ${item.quantity}` })
              .where(eq(productVariants.id, item.productVariantId));
          }
        }
        await tx
          .update(orders)
          .set({ status: "cancelled", paymentStatus: "failed", updatedAt: new Date() })
          .where(eq(orders.id, order.id));
      });
    }
    return { success: false, error: paymentResult.error };
  }

  return { success: true, gatewayUrl: paymentResult.gatewayUrl };
}
