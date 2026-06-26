import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { formatCurrency } from "@/lib/utils";
import { ORDER_STATUS_BADGE_VARIANT } from "@/lib/order-status";
import type { orders as ordersTable } from "@/db/schema/orders";

type Order = typeof ordersTable.$inferSelect;

function formatDate(date: Date | string) {
  return new Date(date).toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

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
    <>
      {/* ── Mobile: card list ── */}
      <div className="space-y-3 md:hidden">
        {orders.map((order) => (
          <div
            key={order.id}
            className="rounded-lg border border-neutral-200 bg-white p-4"
          >
            <div className="flex items-start justify-between gap-3">
              <p className="font-mono text-xs font-medium leading-relaxed text-neutral-700 break-all">
                {order.orderNumber}
              </p>
              <Badge
                variant={ORDER_STATUS_BADGE_VARIANT[order.status]}
                className="shrink-0"
              >
                {order.status}
              </Badge>
            </div>
            <div className="mt-3 flex items-center justify-between">
              <div>
                <p className="text-base font-semibold text-neutral-900">
                  {formatCurrency(Number(order.total))}
                </p>
                <p className="mt-0.5 text-xs text-neutral-400">{formatDate(order.createdAt)}</p>
              </div>
              <Link
                href={`/account/orders/${order.orderNumber}`}
                className="rounded-md bg-neutral-900 px-4 py-2 text-sm font-medium text-white hover:bg-neutral-800 active:bg-neutral-700"
              >
                View
              </Link>
            </div>
          </div>
        ))}
      </div>

      {/* ── Desktop: table ── */}
      <div className="hidden md:block overflow-x-auto rounded-lg border border-neutral-200">
        <table className="w-full min-w-[560px] text-sm">
          <thead className="bg-neutral-50">
            <tr>
              {["Order", "Status", "Total", "Date", ""].map((h) => (
                <th
                  key={h}
                  className="whitespace-nowrap px-4 py-3 text-left text-xs font-medium uppercase tracking-wide text-neutral-500"
                >
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-200">
            {orders.map((order) => (
              <tr key={order.id} className="hover:bg-neutral-50">
                <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-neutral-700">
                  {order.orderNumber}
                </td>
                <td className="whitespace-nowrap px-4 py-3">
                  <Badge variant={ORDER_STATUS_BADGE_VARIANT[order.status]}>
                    {order.status}
                  </Badge>
                </td>
                <td className="whitespace-nowrap px-4 py-3 font-medium text-neutral-900">
                  {formatCurrency(Number(order.total))}
                </td>
                <td className="whitespace-nowrap px-4 py-3 text-neutral-500">
                  {formatDate(order.createdAt)}
                </td>
                <td className="whitespace-nowrap px-4 py-3 text-right">
                  <Link
                    href={`/account/orders/${order.orderNumber}`}
                    className="font-medium text-neutral-700 hover:text-neutral-900 hover:underline"
                  >
                    View →
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
