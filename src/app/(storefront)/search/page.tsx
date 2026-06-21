import type { Metadata } from "next";
import { and, eq, ilike, inArray } from "drizzle-orm";
import { db } from "@/db";
import { products, productVariants } from "@/db/schema/catalog";
import { ProductGrid } from "@/components/storefront/product-grid";
import { toGridProduct } from "@/lib/product-display";

export const metadata: Metadata = {
  title: "Search",
  robots: { index: false, follow: true },
};

type PageProps = { searchParams: Promise<{ q?: string }> };

export default async function SearchPage({ searchParams }: PageProps) {
  const { q } = await searchParams;
  const query = q?.trim() ?? "";

  if (!query) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-16 text-center sm:px-6 lg:px-8">
        <p className="text-sm text-neutral-500">Search for products by name or SKU.</p>
      </div>
    );
  }

  // ILIKE on indexed columns is the pragmatic choice at MVP catalog scale.
  // The natural upgrade path if the catalog grows large is Postgres
  // trigram indexes (pg_trgm) or a dedicated search service — not
  // something an MVP launch needs on day one.
  const nameMatches = await db.query.products.findMany({
    where: and(eq(products.status, "published"), ilike(products.name, `%${query}%`)),
    with: { images: true, variants: true },
  });

  const skuMatchVariants = await db
    .select({ productId: productVariants.productId })
    .from(productVariants)
    .innerJoin(products, eq(productVariants.productId, products.id))
    .where(and(eq(products.status, "published"), ilike(productVariants.sku, `%${query}%`)));

  const skuProductIds = Array.from(new Set(skuMatchVariants.map((v) => v.productId)));
  const skuMatches = skuProductIds.length
    ? await db.query.products.findMany({
        where: inArray(products.id, skuProductIds),
        with: { images: true, variants: true },
      })
    : [];

  const combined = new Map<string, (typeof nameMatches)[number]>();
  for (const product of [...nameMatches, ...skuMatches]) {
    combined.set(product.id, product);
  }
  const results = Array.from(combined.values());

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <h1 className="text-2xl font-semibold tracking-tight text-neutral-900">
        Results for &ldquo;{query}&rdquo;
      </h1>
      <p className="mt-1 text-sm text-neutral-500">
        {results.length} {results.length === 1 ? "product" : "products"} found
      </p>
      <div className="mt-6">
        <ProductGrid
          products={results.map(toGridProduct)}
          emptyMessage="No products matched your search."
        />
      </div>
    </div>
  );
}
