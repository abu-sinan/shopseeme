import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { orders } from "@/db/schema/orders";
import { validateSSLCommerzTransaction } from "@/lib/sslcommerz";

/**
 * SSLCommerz IPN (Instant Payment Notification) endpoint.
 *
 * This is the single source of truth for payment outcome — a POST sent
 * by SSLCommerz's server directly to ours, regardless of whether the
 * customer's browser made it back to success_url. The success/fail/cancel
 * routes (below) are UX-only redirects: they show a page to the customer
 * but NEVER make the authoritative DB update. That update happens here
 * and only here, after independently confirming the payment against
 * SSLCommerz's Validation API — never trusting values from the browser.
 *
 * Configure this URL in the SSLCommerz Merchant Panel:
 * https://merchant.sslcommerz.com/ → Settings → IPN Settings
 * → HTTP Listener URL: https://yourdomain.com/api/payment/sslcommerz/ipn
 */
export async function POST(request: Request) {
  let body: Record<string, string>;
  try {
    const formData = await request.formData();
    body = Object.fromEntries(formData.entries()) as Record<string, string>;
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  const { tran_id, val_id, status } = body;

  // tran_id = our orderNumber (set during session init, see sslcommerz.ts)
  if (!tran_id || !val_id || !status) {
    return NextResponse.json({ error: "Missing required IPN fields" }, { status: 400 });
  }

  const order = await db.query.orders.findFirst({
    where: eq(orders.orderNumber, tran_id),
  });

  if (!order) {
    // Return 200 to SSLCommerz — a 4xx might trigger retries, and an
    // unknown tran_id is our problem, not a network or SSLCommerz error.
    console.error(`IPN received for unknown orderNumber: ${tran_id}`);
    return NextResponse.json({ received: true });
  }

  if (order.paymentStatus === "paid") {
    // Already processed — idempotent, don't double-confirm.
    return NextResponse.json({ received: true });
  }

  if (status !== "VALID" && status !== "VALIDATED") {
    await db
      .update(orders)
      .set({ paymentStatus: "failed", updatedAt: new Date() })
      .where(eq(orders.id, order.id));
    return NextResponse.json({ received: true });
  }

  // Always validate independently — never trust the status value
  // SSLCommerz sent us directly in the IPN body. The Validation API
  // call here is the actual security check.
  const validation = await validateSSLCommerzTransaction(val_id);

  if (!validation.valid) {
    console.error(`IPN validation failed for order ${tran_id}, val_id ${val_id}`);
    await db
      .update(orders)
      .set({ paymentStatus: "failed", updatedAt: new Date() })
      .where(eq(orders.id, order.id));
    return NextResponse.json({ received: true });
  }

  // Amount check — confirm what SSLCommerz validated matches what we
  // expect, rather than trusting the gateway's amount field directly.
  const expectedTotal = Number(order.total);
  if (Math.abs(validation.amount - expectedTotal) > 0.01) {
    console.error(
      `IPN amount mismatch for order ${tran_id}: expected ${expectedTotal}, got ${validation.amount}`
    );
    await db
      .update(orders)
      .set({ paymentStatus: "failed", updatedAt: new Date() })
      .where(eq(orders.id, order.id));
    return NextResponse.json({ received: true });
  }

  await db
    .update(orders)
    .set({
      paymentStatus: "paid",
      sslValId: validation.valId,
      status: "confirmed",
      updatedAt: new Date(),
    })
    .where(eq(orders.id, order.id));

  return NextResponse.json({ received: true });
}
