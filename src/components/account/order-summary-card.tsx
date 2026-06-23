import { formatCurrency } from "@/lib/utils";
import type { orders as ordersTable, orderItems as orderItemsTable } from "@/db/schema/orders";

type Order = typeof ordersTable.$inferSelect & {
  items: (typeof orderItemsTable.$inferSelect)[];
};

const STATUS_STYLES: Record<string, string> = {
  pending: "bg-amber-100 text-amber-700",
  confirmed: "bg-blue-100 text-blue-700",
  shipped: "bg-purple-100 text-purple-700",
  delivered: "bg-green-100 text-green-700",
  cancelled: "bg-red-100 text-red-700",
};

const PAYMENT_STATUS_STYLES: Record<string, string> = {
  pending: "bg-neutral-100 text-neutral-600",
  paid: "bg-green-100 text-green-700",
  failed: "bg-red-100 text-red-700",
};

export function OrderSummaryCard({ order }: { order: Order }) {
  return (
    <div className="rounded-lg border border-neutral-200 p-6">
      <div className="flex items-start justify-between border-b border-neutral-200 pb-4">
        <div>
          <p className="text-xs text-neutral-500">Order number</p>
          <p className="font-mono text-sm font-medium text-neutral-900">{order.orderNumber}</p>
          <p className="mt-1 text-xs capitalize text-neutral-400">
            {order.paymentMethod === "sslcommerz" ? "Card / Mobile banking" : "Cash on delivery"}
          </p>
        </div>
        <div className="flex flex-col items-end gap-1.5">
          <span
            className={`rounded-full px-3 py-1 text-xs font-medium capitalize ${
              STATUS_STYLES[order.status] ?? "bg-neutral-100 text-neutral-700"
            }`}
          >
            {order.status}
          </span>
          {order.paymentMethod === "sslcommerz" && (
            <span
              className={`rounded-full px-3 py-1 text-xs font-medium capitalize ${
                PAYMENT_STATUS_STYLES[order.paymentStatus] ?? "bg-neutral-100 text-neutral-600"
              }`}
            >
              Payment: {order.paymentStatus}
            </span>
          )}
        </div>
      </div>

      <ul className="divide-y divide-neutral-100">
        {order.items.map((item) => (
          <li key={item.id} className="flex justify-between py-3 text-sm">
            <span className="text-neutral-600">
              {item.productName} ({item.color}/{item.size}) × {item.quantity}
            </span>
            <span className="font-medium text-neutral-900">
              {formatCurrency(Number(item.subtotal))}
            </span>
          </li>
        ))}
      </ul>

      <div className="space-y-2 border-t border-neutral-200 pt-4">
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

      <div className="mt-6 border-t border-neutral-200 pt-4 text-sm text-neutral-600">
        <p className="font-medium text-neutral-900">Delivering to</p>
        <p className="mt-1">{order.customerName}</p>
        <p>{order.address}</p>
        <p>
          {order.city} · {order.customerPhone}
        </p>
        {order.note && <p className="mt-2 text-neutral-500">Note: {order.note}</p>}
      </div>
    </div>
  );
}
