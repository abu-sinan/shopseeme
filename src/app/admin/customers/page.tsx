import { asc, count, eq, ne, sql } from "drizzle-orm";
import { db } from "@/db";
import { user } from "@/db/schema/auth";
import { orders } from "@/db/schema/orders";
import { CustomerTable } from "./customer-table";

async function getCustomersWithStats() {
  const [customers, orderCounts, spendingTotals] = await Promise.all([
    db
      .select({ id: user.id, name: user.name, email: user.email, phone: user.phone })
      .from(user)
      .where(eq(user.role, "customer"))
      .orderBy(asc(user.name)),

    // Total orders counts everything the customer placed, regardless of
    // status — an order that was later cancelled still happened.
    db.select({ userId: orders.userId, totalOrders: count(orders.id) }).from(orders).groupBy(orders.userId),

    // Total spending excludes cancelled orders, consistent with how the
    // dashboard's "Total Revenue" stat is computed.
    db
      .select({
        userId: orders.userId,
        totalSpending: sql<string>`coalesce(sum(${orders.total}), 0)`,
      })
      .from(orders)
      .where(ne(orders.status, "cancelled"))
      .groupBy(orders.userId),
  ]);

  const orderCountMap = new Map(orderCounts.map((row) => [row.userId, row.totalOrders]));
  const spendingMap = new Map(spendingTotals.map((row) => [row.userId, Number(row.totalSpending)]));

  return customers.map((c) => ({
    ...c,
    totalOrders: orderCountMap.get(c.id) ?? 0,
    totalSpending: spendingMap.get(c.id) ?? 0,
  }));
}

export default async function AdminCustomersPage() {
  const customers = await getCustomersWithStats();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-neutral-900">Customers</h1>
        <p className="text-sm text-neutral-500">{customers.length} registered customers.</p>
      </div>
      <CustomerTable data={customers} />
    </div>
  );
}
