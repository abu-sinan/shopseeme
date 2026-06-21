import { desc } from "drizzle-orm";
import { db } from "@/db";
import { products } from "@/db/schema/catalog";
import { ProductTable } from "./product-table";

export default async function ProductsPage() {
  const rows = await db.query.products.findMany({
    with: { category: true, subcategory: true, images: true, variants: true },
    orderBy: [desc(products.createdAt)],
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-neutral-900">Products</h1>
        <p className="text-sm text-neutral-500">Manage your catalog, variants, and stock.</p>
      </div>
      <ProductTable data={rows} />
    </div>
  );
}
