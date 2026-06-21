import { notFound } from "next/navigation";
import Link from "next/link";
import { eq } from "drizzle-orm";
import { ArrowLeft } from "lucide-react";
import { db } from "@/db";
import { orders } from "@/db/schema/orders";
import { OrderStatusSelect } from "@/components/admin/orders/order-status-select";
import { RealtimeOrderListener } from "@/components/realtime/realtime-order-listener";
import { formatCurrency } from "@/lib/utils";

export default async function AdminOrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const order = await db.query.orders.findFirst({
    where: eq(orders.id, id),
    with: { items: true, customer: true },
  });

  if (!order) {
    notFound();
  }

  return (
    <div className="max-w-3xl space-y-6">
      <Link
        href="/admin/orders"
        className="inline-flex items-center gap-1.5 text-sm text-neutral-500 hover:text-neutral-900"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to orders
      </Link>

      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-mono text-xl font-semibold text-neutral-900">
            {order.orderNumber}
          </h1>
          <p className="text-sm text-neutral-500">
            Placed{" "}
            {new Date(order.createdAt).toLocaleDateString("en-US", {
              year: "numeric",
              month: "short",
              day: "numeric",
            })}
          </p>
        </div>
        <div className="flex items-center gap-4">
          <RealtimeOrderListener orderId={order.id} />
          <OrderStatusSelect orderId={order.id} status={order.status} />
        </div>
      </div>

      <div className="rounded-lg border border-neutral-200 bg-white p-6">
        <h2 className="mb-4 text-sm font-semibold text-neutral-900">Items</h2>
        <ul className="divide-y divide-neutral-100">
          {order.items.map((item) => (
            <li key={item.id} className="flex items-center justify-between py-3 text-sm">
              <div>
                <p className="font-medium text-neutral-900">{item.productName}</p>
                <p className="text-xs text-neutral-500">
                  {item.color}/{item.size} · {item.sku} · Qty {item.quantity}
                </p>
              </div>
              <span className="font-medium text-neutral-900">
                {formatCurrency(Number(item.subtotal))}
              </span>
            </li>
          ))}
        </ul>

        <div className="mt-4 space-y-2 border-t border-neutral-200 pt-4">
          <div className="flex justify-between text-sm text-neutral-600">
            <span>Subtotal</span>
            <span>{formatCurrency(Number(order.subtotal))}</span>
          </div>
          <div className="flex justify-between text-sm text-neutral-600">
            <span>Delivery</span>
            <span>{formatCurrency(Number(order.deliveryCharge))}</span>
          </div>
          <div className="flex justify-between border-t border-neutral-200 pt-2 text-base font-semibold text-neutral-900">
            <span>Total</span>
            <span>{formatCurrency(Number(order.total))}</span>
          </div>
        </div>
      </div>

      <div className="grid gap-6 sm:grid-cols-2">
        <div className="rounded-lg border border-neutral-200 bg-white p-6">
          <h2 className="mb-3 text-sm font-semibold text-neutral-900">Customer account</h2>
          <dl className="space-y-1.5 text-sm">
            <div className="flex justify-between">
              <dt className="text-neutral-500">Name</dt>
              <dd className="text-neutral-900">{order.customer.name}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-neutral-500">Email</dt>
              <dd className="text-neutral-900">{order.customer.email}</dd>
            </div>
            {order.customer.phone && (
              <div className="flex justify-between">
                <dt className="text-neutral-500">Phone</dt>
                <dd className="text-neutral-900">{order.customer.phone}</dd>
              </div>
            )}
          </dl>
        </div>

        <div className="rounded-lg border border-neutral-200 bg-white p-6">
          {/* Snapshotted at checkout — can legitimately differ from the
              account info above if the customer used a different name,
              phone, or shipped to someone else's address. */}
          <h2 className="mb-3 text-sm font-semibold text-neutral-900">Shipping details</h2>
          <p className="text-sm text-neutral-900">{order.customerName}</p>
          <p className="text-sm text-neutral-600">{order.address}</p>
          <p className="text-sm text-neutral-600">
            {order.city} · {order.customerPhone}
          </p>
          {order.note && (
            <p className="mt-2 text-sm text-neutral-500">Note: {order.note}</p>
          )}
        </div>
      </div>
    </div>
  );
}
