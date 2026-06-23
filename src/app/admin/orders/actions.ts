"use server";

import { revalidatePath } from "next/cache";
import { eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { orders } from "@/db/schema/orders";
import { productVariants } from "@/db/schema/catalog";
import { requireAdmin } from "@/lib/require-admin";
import { ORDER_STATUSES } from "@/lib/order-status";
import { broadcastUpdate } from "@/lib/realtime";
import { sendOrderStatusEmail } from "@/lib/email";

export type ActionResult = { success: true } | { success: false; error: string };

const statusSchema = z.enum(ORDER_STATUSES);

export async function updateOrderStatus(orderId: string, status: unknown): Promise<ActionResult> {
  await requireAdmin();

  const parsed = statusSchema.safeParse(status);
  if (!parsed.success) {
    return { success: false, error: "Invalid status" };
  }

  const order = await db.query.orders.findFirst({
    where: eq(orders.id, orderId),
    with: { items: true, customer: true },
  });
  if (!order) {
    return { success: false, error: "Order not found" };
  }

  try {
    await db.transaction(async (tx) => {
      // Checkout decremented stock atomically when this order was placed
      // — cancelling it is the natural inverse, so restock each line item.
      // Only runs on the transition INTO cancelled (not if it's already
      // cancelled), and only for items whose variant still exists (a
      // deleted variant's order_item has productVariantId = null via
      // ON DELETE SET NULL, so there's nothing left to restock).
      //
      // Known limitation: reverting a cancelled order back to another
      // status does NOT re-decrement stock. Handling that symmetrically
      // would mean reconstructing "was this stock already given back"
      // state, which is more bidirectional inventory tracking than an
      // MVP needs — flagged in SETUP.md rather than silently half-built.
      if (parsed.data === "cancelled" && order.status !== "cancelled") {
        for (const item of order.items) {
          if (item.productVariantId) {
            await tx
              .update(productVariants)
              .set({ stock: sql`${productVariants.stock} + ${item.quantity}` })
              .where(eq(productVariants.id, item.productVariantId));
          }
        }
      }

      await tx
        .update(orders)
        .set({ status: parsed.data, updatedAt: new Date() })
        .where(eq(orders.id, orderId));
    });
  } catch (err) {
    console.error("updateOrderStatus failed:", err);
    return { success: false, error: "Something went wrong. Please try again." };
  }

  revalidatePath("/admin/orders");
  revalidatePath(`/admin/orders/${orderId}`);
  // Dashboard's pending-order count and revenue stat both depend on
  // order status, so they need to revalidate too.
  revalidatePath("/admin");

  // Realtime and email are both nice-to-haves layered on top of the
  // (already-committed) status change above — neither can turn a
  // successful status change into a failed action.
  try {
    await broadcastUpdate(`order-${orderId}`, "status_changed");
    await broadcastUpdate("admin-orders", "order_updated");
  } catch (err) {
    console.error("Realtime broadcast failed:", err);
  }

  try {
    await sendOrderStatusEmail({
      email: order.customer.email,
      orderNumber: order.orderNumber,
      status: parsed.data,
    });
  } catch (err) {
    console.error("sendOrderStatusEmail failed:", err);
  }

  return { success: true };
}
