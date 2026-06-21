import { asc } from "drizzle-orm";
import { db } from "@/db";
import { categories, subcategories } from "@/db/schema/catalog";
import { ProductCoreForm } from "@/components/admin/products/product-core-form";

export default async function NewProductPage() {
  const [categoryRows, subcategoryRows] = await Promise.all([
    db.select().from(categories).orderBy(asc(categories.name)),
    db.select().from(subcategories).orderBy(asc(subcategories.name)),
  ]);

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-neutral-900">New product</h1>
        <p className="text-sm text-neutral-500">
          Save the basics first — you&apos;ll add images and variants on the next screen.
        </p>
      </div>
      <ProductCoreForm mode="create" categories={categoryRows} subcategories={subcategoryRows} />
    </div>
  );
}
