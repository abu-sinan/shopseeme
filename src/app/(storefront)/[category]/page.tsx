import { notFound } from "next/navigation";
import { and, asc, eq } from "drizzle-orm";
import type { Metadata } from "next";
import { db } from "@/db";
import { categories, subcategories, products } from "@/db/schema/catalog";
import { ProductGrid } from "@/components/storefront/product-grid";
import { PlpFilters } from "@/components/storefront/plp-filters";
import { toGridProduct } from "@/lib/product-display";

type PageProps = {
  params: Promise<{ category: string }>;
  searchParams: Promise<{
    subcategory?: string;
    minPrice?: string;
    maxPrice?: string;
    size?: string;
    color?: string;
    sort?: string;
  }>;
};

async function getCategory(slug: string) {
  return db.query.categories.findFirst({ where: eq(categories.slug, slug) });
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { category: slug } = await params;
  const category = await getCategory(slug);
  if (!category) return {};

  return {
    title: category.name,
    description:
      category.description ?? `Shop ${category.name} at ShopSeeMe — premium clothing, COD available.`,
    openGraph: {
      title: category.name,
      description: category.description ?? `Shop ${category.name} at ShopSeeMe.`,
    },
  };
}

export default async function CategoryPage({ params, searchParams }: PageProps) {
  const { category: categorySlug } = await params;
  const filters = await searchParams;

  const category = await getCategory(categorySlug);
  if (!category) notFound();

  const subcategoryRows = await db
    .select()
    .from(subcategories)
    .where(eq(subcategories.categoryId, category.id))
    .orderBy(asc(subcategories.name));

  const selectedSubcategory = filters.subcategory
    ? subcategoryRows.find((s) => s.slug === filters.subcategory)
    : undefined;

  // Subcategory filtering happens at the DB level (cheap, indexed).
  // Price/size/color happen in JS below — they're per-variant attributes,
  // and at MVP catalog scale (dozens to low hundreds of products) a single
  // indexed query plus in-memory filtering is simpler and just as fast as
  // hand-rolled EXISTS subqueries. The natural upgrade path if the catalog
  // grows large is a dedicated search/filter index (e.g. Meilisearch,
  // Postgres full-text + GIN), not more SQL here.
  const categoryProducts = await db.query.products.findMany({
    where: and(
      eq(products.categoryId, category.id),
      eq(products.status, "published"),
      selectedSubcategory ? eq(products.subcategoryId, selectedSubcategory.id) : undefined
    ),
    with: { images: true, variants: true },
  });

  // Facet options always reflect the full category (not the
  // currently-filtered set) so the filter UI doesn't shrink confusingly
  // as selections are made — standard e-commerce filter UX.
  const availableSizes = Array.from(
    new Set(categoryProducts.flatMap((p) => p.variants.map((v) => v.size).filter((s): s is string => !!s)))
  ).sort();
  const availableColors = Array.from(
    new Set(categoryProducts.flatMap((p) => p.variants.map((v) => v.color).filter((c): c is string => !!c)))
  ).sort();

  const selectedSizes = filters.size?.split(",").filter(Boolean) ?? [];
  const selectedColors = filters.color?.split(",").filter(Boolean) ?? [];
  const minPrice = filters.minPrice ? Number(filters.minPrice) : undefined;
  const maxPrice = filters.maxPrice ? Number(filters.maxPrice) : undefined;

  let filtered = categoryProducts.filter((product) => {
    if (selectedSizes.length && !product.variants.some((v) => v.size && selectedSizes.includes(v.size))) {
      return false;
    }
    if (
      selectedColors.length &&
      !product.variants.some((v) => v.color && selectedColors.includes(v.color))
    ) {
      return false;
    }
    if (minPrice !== undefined || maxPrice !== undefined) {
      const matchesPrice = product.variants.some((v) => {
        const effective = Number(v.salePrice ?? v.price);
        if (minPrice !== undefined && effective < minPrice) return false;
        if (maxPrice !== undefined && effective > maxPrice) return false;
        return true;
      });
      if (!matchesPrice) return false;
    }
    return true;
  });

  if (filters.sort === "price-asc" || filters.sort === "price-desc") {
    filtered = [...filtered].sort((a, b) => {
      const aPrice = Math.min(...a.variants.map((v) => Number(v.salePrice ?? v.price)));
      const bPrice = Math.min(...b.variants.map((v) => Number(v.salePrice ?? v.price)));
      return filters.sort === "price-asc" ? aPrice - bPrice : bPrice - aPrice;
    });
  } else {
    filtered = [...filtered].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <h1 className="text-2xl font-semibold tracking-tight text-neutral-900">{category.name}</h1>
      <p className="mt-1 text-sm text-neutral-500">
        {filtered.length} {filtered.length === 1 ? "product" : "products"}
      </p>

      {/* Mobile: filter toggle sits inline, then products below */}
      {/* Desktop: two-column sidebar + grid */}
      <div className="mt-6 lg:grid lg:grid-cols-[240px_1fr] lg:gap-8">
        <PlpFilters
          subcategories={subcategoryRows}
          availableSizes={availableSizes}
          availableColors={availableColors}
        />
        <div className="mt-4 lg:mt-0">
          <ProductGrid
            products={filtered.map(toGridProduct)}
            emptyMessage="No products match these filters."
          />
        </div>
      </div>
    </div>
  );
}
