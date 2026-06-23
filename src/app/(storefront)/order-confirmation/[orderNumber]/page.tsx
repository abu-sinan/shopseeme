import { redirect, notFound } from "next/navigation";
import Link from "next/link";
import { headers } from "next/headers";
import { eq } from "drizzle-orm";
import { CheckCircle2, Clock } from "lucide-react";
import { db } from "@/db";
import { auth } from "@/lib/auth";
import { orders } from "@/db/schema/orders";
import { Button } from "@/components/ui/button";
import { OrderSummaryCard } from "@/components/account/order-summary-card";
import { RealtimeOrderListener } from "@/components/realtime/realtime-order-listener";

export default async function OrderConfirmationPage({
  params,
  searchParams,
}: {
  params: Promise<{ orderNumber: string }>;
  searchParams: Promise<{ payment?: string }>;
}) {
  const { orderNumber } = await params;
  const { payment } = await searchParams;

  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) {
    redirect(`/login?redirect=/order-confirmation/${orderNumber}`);
  }

  const order = await db.query.orders.findFirst({
    where: eq(orders.orderNumber, orderNumber),
    with: { items: true },
  });

  // Order numbers are high-entropy and hard to guess, but we still verify
  // ownership rather than trusting the URL — someone else's order should
  // never be viewable just by knowing (or guessing) its number.
  if (!order || order.userId !== session.user.id) {
    notFound();
  }

  const isProcessing = payment === "processing" && order.paymentStatus !== "paid";
  const isPaid = order.paymentMethod === "sslcommerz" && order.paymentStatus === "paid";

  return (
    <div className="mx-auto max-w-2xl px-4 py-16 sm:px-6 lg:px-8">
      <div className="text-center">
        {isProcessing ? (
          <Clock className="mx-auto h-12 w-12 text-amber-500" />
        ) : (
          <CheckCircle2 className="mx-auto h-12 w-12 text-green-600" />
        )}
        <h1 className="mt-4 text-2xl font-semibold tracking-tight text-neutral-900">
          {isProcessing ? "Confirming your payment" : "Order placed"}
        </h1>
        <p className="mt-2 text-sm text-neutral-500">
          {isProcessing
            ? "We're verifying your payment — this usually takes a few seconds. This page will update automatically."
            : isPaid
              ? "Payment confirmed. We'll start preparing your order."
              : "We'll deliver to your address — pay with cash on arrival."}
        </p>
        <div className="mt-3 flex justify-center">
          <RealtimeOrderListener orderId={order.id} />
        </div>
      </div>

      <div className="mt-10">
        <OrderSummaryCard order={order} />
      </div>

      <div className="mt-8 flex justify-center gap-3">
        <Link href="/account">
          <Button variant="outline">View my orders</Button>
        </Link>
        <Link href="/">
          <Button variant="outline">Continue shopping</Button>
        </Link>
      </div>
    </div>
  );
}
