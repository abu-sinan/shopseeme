import { notFound } from "next/navigation";
import Link from "next/link";
import { headers } from "next/headers";
import { eq } from "drizzle-orm";
import { ArrowLeft } from "lucide-react";
import { db } from "@/db";
import { auth } from "@/lib/auth";
import { orders } from "@/db/schema/orders";
import { OrderSummaryCard } from "@/components/account/order-summary-card";
import { RealtimeOrderListener } from "@/components/realtime/realtime-order-listener";

export default async function AccountOrderDetailsPage({
  params,
}: {
  params: Promise<{ orderNumber: string }>;
}) {
  const { orderNumber } = await params;

  // Session existence is already guaranteed by src/app/account/layout.tsx
  // — this page only needs to verify the order belongs to that session.
  const session = await auth.api.getSession({ headers: await headers() });

  const order = await db.query.orders.findFirst({
    where: eq(orders.orderNumber, orderNumber),
    with: { items: true },
  });

  if (!order || order.userId !== session?.user.id) {
    notFound();
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-10 sm:px-6 lg:px-8">
      <Link
        href="/account"
        className="inline-flex items-center gap-1.5 text-sm text-neutral-500 hover:text-neutral-900"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to orders
      </Link>

      <div className="mt-4 flex items-center justify-between">
        <h1 className="text-2xl font-semibold tracking-tight text-neutral-900">
          Order details
        </h1>
        <RealtimeOrderListener orderId={order.id} />
      </div>

      <div className="mt-6">
        <OrderSummaryCard order={order} />
      </div>
    </div>
  );
}
