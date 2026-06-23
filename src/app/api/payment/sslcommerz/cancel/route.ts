import { NextResponse } from "next/server";
import { eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { orders } from "@/db/schema/orders";
import { productVariants } from "@/db/schema/catalog";

/**
 * Customer clicked "Cancel" on SSLCommerz's payment page before paying.
 * Same restock+cancel logic as the fail handler — copied rather than
 * shared for the same reason (Route Handler context, not Server Action).
 */
export async function POST(request: Request) {
  let body: Record<string, string> = {};
  try {
    const formData = await request.formData();
    body = Object.fromEntries(formData.entries()) as Record<string, string>;
  } catch {
    // fall through
  }

  const orderNumber = body.value_a ?? body.tran_id ?? "";

  if (orderNumber) {
    const order = await db.query.orders.findFirst({
      where: eq(orders.orderNumber, orderNumber),
      with: { items: true },
    });

    if (order && order.status === "pending" && order.paymentStatus !== "paid") {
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
  }

  return NextResponse.redirect(
    new URL(
      `/payment-cancelled?order=${orderNumber}`,
      process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000"
    )
  );
}
