import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { orders } from "@/db/schema/orders";

/**
 * UX redirect only — SSLCommerz sends the customer here after a
 * successful card interaction. It also POSTs val_id in the request body,
 * but we deliberately do NOT update the order's payment status here.
 * That happens exclusively in the IPN handler, which uses SSLCommerz's
 * own Validation API to confirm it — the browser redirect can be faked.
 */
export async function POST(request: Request) {
  let body: Record<string, string> = {};
  try {
    const formData = await request.formData();
    body = Object.fromEntries(formData.entries()) as Record<string, string>;
  } catch {
    // fall through to redirect
  }

  const orderNumber = body.value_a ?? body.tran_id ?? "";

  // Wait briefly for IPN to arrive first (IPN is typically server-to-server
  // and may beat the browser redirect, but this is a best-effort courtesy
  // so the customer sees a confirmed status if IPN already landed).
  if (orderNumber) {
    await new Promise((resolve) => setTimeout(resolve, 1500));
    const order = await db.query.orders.findFirst({
      where: eq(orders.orderNumber, orderNumber),
    });

    const redirectPath =
      order?.paymentStatus === "paid"
        ? `/order-confirmation/${orderNumber}`
        : `/order-confirmation/${orderNumber}?payment=processing`;

    return NextResponse.redirect(
      new URL(redirectPath, process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000")
    );
  }

  return NextResponse.redirect(
    new URL("/", process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000")
  );
}
