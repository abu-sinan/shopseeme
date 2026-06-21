import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { formatCurrency } from "@/lib/utils";
import { ORDER_STATUS_BADGE_VARIANT } from "@/lib/order-status";
import type { orders as ordersTable } from "@/db/schema/orders";

type Order = typeof ordersTable.$inferSelect;

export function OrderHistoryTable({ orders }: { orders: Order[] }) {
  if (orders.length === 0) {
    return (
      <div className="flex h-32 flex-col items-center justify-center rounded-lg border border-dashed border-neutral-300 text-center">
        <p className="text-sm text-neutral-500">You haven&apos;t placed any orders yet.</p>
        <Link href="/" className="mt-2 text-sm font-medium text-neutral-900 hover:underline">
          Start shopping
        </Link>
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-lg border border-neutral-200">
      <table className="w-full text-sm">
        <thead className="bg-neutral-50">
          <tr>
            <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wide text-neutral-500">
              Order
            </th>
            <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wide text-neutral-500">
              Status
            </th>
            <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wide text-neutral-500">
              Total
            </th>
            <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wide text-neutral-500">
              Date
            </th>
            <th className="px-4 py-3" />
          </tr>
        </thead>
        <tbody className="divide-y divide-neutral-200">
          {orders.map((order) => (
            <tr key={order.id} className="hover:bg-neutral-50">
              <td className="px-4 py-3 font-mono text-xs text-neutral-700">{order.orderNumber}</td>
              <td className="px-4 py-3">
                <Badge variant={ORDER_STATUS_BADGE_VARIANT[order.status]}>{order.status}</Badge>
              </td>
              <td className="px-4 py-3 font-medium text-neutral-900">
                {formatCurrency(Number(order.total))}
              </td>
              <td className="px-4 py-3 text-neutral-500">
                {new Date(order.createdAt).toLocaleDateString("en-US", {
                  year: "numeric",
                  month: "short",
                  day: "numeric",
                })}
              </td>
              <td className="px-4 py-3 text-right">
                <Link
                  href={`/account/orders/${order.orderNumber}`}
                  className="font-medium text-neutral-700 hover:text-neutral-900 hover:underline"
                >
                  View
                </Link>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
