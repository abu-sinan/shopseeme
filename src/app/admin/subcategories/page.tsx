import { asc } from "drizzle-orm";
import { db } from "@/db";
import { categories, subcategories } from "@/db/schema/catalog";
import { SubcategoryTable } from "./subcategory-table";

export default async function SubcategoriesPage() {
  const [subcategoryRows, categoryRows] = await Promise.all([
    db.query.subcategories.findMany({
      with: { category: true },
      orderBy: [asc(subcategories.createdAt)],
    }),
    db.select().from(categories).orderBy(asc(categories.name)),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-neutral-900">Subcategories</h1>
        <p className="text-sm text-neutral-500">Each subcategory belongs to one category.</p>
      </div>
      <SubcategoryTable data={subcategoryRows} categories={categoryRows} />
    </div>
  );
}
