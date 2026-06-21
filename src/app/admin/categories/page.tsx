import { asc } from "drizzle-orm";
import { db } from "@/db";
import { categories } from "@/db/schema/catalog";
import { CategoryTable } from "./category-table";

export default async function CategoriesPage() {
  const rows = await db.select().from(categories).orderBy(asc(categories.sortOrder), asc(categories.name));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-neutral-900">Categories</h1>
        <p className="text-sm text-neutral-500">Top-level groupings like Men, Women, Kids.</p>
      </div>
      <CategoryTable data={rows} />
    </div>
  );
}
