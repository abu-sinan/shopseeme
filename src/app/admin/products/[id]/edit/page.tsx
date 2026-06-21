import { notFound } from "next/navigation";
import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { categories, subcategories, products } from "@/db/schema/catalog";
import { ProductCoreForm } from "@/components/admin/products/product-core-form";
import { ImageManager } from "@/components/admin/products/image-manager";
import { VariantManager } from "@/components/admin/products/variant-manager";

export default async function EditProductPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const [product, categoryRows, subcategoryRows] = await Promise.all([
    db.query.products.findFirst({
      where: eq(products.id, id),
      with: { images: true, variants: true },
    }),
    db.select().from(categories).orderBy(asc(categories.name)),
    db.select().from(subcategories).orderBy(asc(subcategories.name)),
  ]);

  if (!product) {
    notFound();
  }

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-neutral-900">Edit product</h1>
        <p className="text-sm text-neutral-500">{product.name}</p>
      </div>
      <ProductCoreForm
        mode="edit"
        product={product}
        categories={categoryRows}
        subcategories={subcategoryRows}
      />
      <ImageManager productId={product.id} images={product.images} />
      <VariantManager productId={product.id} variants={product.variants} />
    </div>
  );
}
