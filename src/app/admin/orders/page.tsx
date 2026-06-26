import { desc } from "drizzle-orm";
import { db } from "@/db";
import { orders } from "@/db/schema/orders";
import { OrderTable } from "./order-table";
import { RealtimeOrdersListener } from "@/components/realtime/realtime-orders-listener";

export default async function AdminOrdersPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const { status } = await searchParams;

  const rows = await db.query.orders.findMany({
    orderBy: [desc(orders.createdAt)],
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-neutral-900">Orders</h1>
          <p className="text-sm text-neutral-500">View orders and manage their status.</p>
        </div>
        <RealtimeOrdersListener />
      </div>
      <OrderTable data={rows} initialStatus={status ?? "all"} />
    </div>
  );
}
