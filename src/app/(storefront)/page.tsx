import { and, asc, desc, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import { categories, products, productVariants } from "@/db/schema/catalog";
import { orderItems } from "@/db/schema/orders";
import { Hero } from "@/components/storefront/hero";
import { CategoryTiles } from "@/components/storefront/category-tiles";
import { ProductSection } from "@/components/storefront/product-section";
import { ProductGrid } from "@/components/storefront/product-grid";
import { NewsletterForm } from "@/components/storefront/newsletter-form";
import { toGridProduct } from "@/lib/product-display";

const SECTION_LIMIT = 8;

async function getBestSellers() {
  const ranked = await db
    .select({
      productId: productVariants.productId,
      totalSold: sql<number>`coalesce(sum(${orderItems.quantity}), 0)`.as("total_sold"),
    })
    .from(orderItems)
    .innerJoin(productVariants, eq(orderItems.productVariantId, productVariants.id))
    .innerJoin(products, eq(productVariants.productId, products.id))
    .where(eq(products.status, "published"))
    .groupBy(productVariants.productId)
    .orderBy(desc(sql`total_sold`))
    .limit(SECTION_LIMIT);

  if (ranked.length === 0) return [];

  const ids = ranked.map((r) => r.productId);
  const rows = await db.query.products.findMany({
    where: inArray(products.id, ids),
    with: { images: true, variants: true },
  });

  // The second query doesn't preserve order, so re-sort to match the
  // ranked-by-quantity order from the aggregate query above.
  const order = new Map(ids.map((id, i) => [id, i]));
  return rows.sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0));
}

export default async function HomePage() {
  const [categoryRows, featuredProducts, newArrivals, bestSellers] = await Promise.all([
    db.select().from(categories).orderBy(asc(categories.sortOrder), asc(categories.name)),
    db.query.products.findMany({
      where: and(eq(products.featured, true), eq(products.status, "published")),
      with: { images: true, variants: true },
      orderBy: [desc(products.createdAt)],
      limit: SECTION_LIMIT,
    }),
    db.query.products.findMany({
      where: and(eq(products.newArrival, true), eq(products.status, "published")),
      with: { images: true, variants: true },
      orderBy: [desc(products.createdAt)],
      limit: SECTION_LIMIT,
    }),
    getBestSellers(),
  ]);

  return (
    <>
      <Hero primaryCategorySlug={categoryRows[0]?.slug} />

      <CategoryTiles categories={categoryRows} />

      {featuredProducts.length > 0 && (
        <ProductSection title="Featured">
          <ProductGrid products={featuredProducts.map(toGridProduct)} />
        </ProductSection>
      )}

      {newArrivals.length > 0 && (
        <ProductSection title="New arrivals">
          <ProductGrid products={newArrivals.map(toGridProduct)} />
        </ProductSection>
      )}

      {/* Computed from real order history — hidden entirely until the
          store has its first orders, rather than showing fake "best
          sellers" with no sales behind them. */}
      {bestSellers.length > 0 && (
        <ProductSection title="Best sellers">
          <ProductGrid products={bestSellers.map(toGridProduct)} />
        </ProductSection>
      )}

      <NewsletterForm />
    </>
  );
}
