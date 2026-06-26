import { count, sum, eq, ne } from "drizzle-orm";
import { DollarSign, ShoppingBag, Clock, Users, Shirt } from "lucide-react";
import { db } from "@/db";
import { orders } from "@/db/schema/orders";
import { products } from "@/db/schema/catalog";
import { user } from "@/db/schema/auth";
import { StatCard } from "@/components/admin/stat-card";
import { RealtimeOrdersListener } from "@/components/realtime/realtime-orders-listener";
import { formatCurrency } from "@/lib/utils";

async function getDashboardStats() {
  const [[revenueRow], [orderCountRow], [pendingCountRow], [customerCountRow], [productCountRow]] =
    await Promise.all([
      db.select({ total: sum(orders.total) }).from(orders).where(ne(orders.status, "cancelled")),
      db.select({ value: count() }).from(orders),
      db.select({ value: count() }).from(orders).where(eq(orders.status, "pending")),
      db.select({ value: count() }).from(user).where(eq(user.role, "customer")),
      db.select({ value: count() }).from(products),
    ]);

  return {
    revenue: Number(revenueRow?.total ?? 0),
    totalOrders: orderCountRow?.value ?? 0,
    pendingOrders: pendingCountRow?.value ?? 0,
    customers: customerCountRow?.value ?? 0,
    products: productCountRow?.value ?? 0,
  };
}

export default async function AdminDashboardPage() {
  const stats = await getDashboardStats();

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-neutral-900">Dashboard</h1>
          <p className="text-sm text-neutral-500">Overview of your store.</p>
        </div>
        <RealtimeOrdersListener />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        {/* Revenue is not linkable — there's no dedicated revenue drill-down page */}
        <StatCard
          label="Total Revenue"
          value={formatCurrency(stats.revenue)}
          icon={DollarSign}
        />
        <StatCard
          label="Total Orders"
          value={stats.totalOrders}
          icon={ShoppingBag}
          href="/admin/orders"
        />
        <StatCard
          label="Pending Orders"
          value={stats.pendingOrders}
          icon={Clock}
          href="/admin/orders?status=pending"
        />
        <StatCard
          label="Customers"
          value={stats.customers}
          icon={Users}
          href="/admin/customers"
        />
        <StatCard
          label="Products"
          value={stats.products}
          icon={Shirt}
          href="/admin/products"
        />
      </div>
    </div>
  );
}
