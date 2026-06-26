import { notFound } from "next/navigation";
import Link from "next/link";
import type { Metadata } from "next";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { products } from "@/db/schema/catalog";
import { ProductGallery } from "@/components/storefront/product-gallery";
import { ProductPurchasePanel } from "@/components/storefront/product-purchase-panel";
import { ProductGrid } from "@/components/storefront/product-grid";
import { getPrimaryImageUrl, toGridProduct } from "@/lib/product-display";

type PageProps = { params: Promise<{ slug: string }> };

async function getProduct(slug: string) {
  return db.query.products.findFirst({
    where: eq(products.slug, slug),
    with: {
      category: true,
      subcategory: true,
      images: { orderBy: (img, { asc }) => [asc(img.sortOrder)] },
      variants: true,
    },
  });
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const product = await getProduct(slug);

  if (!product || product.status !== "published") return {};

  const title = product.metaTitle || product.name;
  const description =
    product.metaDescription ||
    product.description?.slice(0, 160) ||
    `Shop ${product.name} at ShopSeeMe.`;
  const image = getPrimaryImageUrl(product.images);

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: "website",
      images: image ? [{ url: image }] : undefined,
    },
  };
}

export default async function ProductPage({ params }: PageProps) {
  const { slug } = await params;
  const product = await getProduct(slug);

  // Drafts/archived products aren't publicly reachable, same as the PLP
  // only ever querying status = 'published'.
  if (!product || product.status !== "published") {
    notFound();
  }

  const primaryImage = getPrimaryImageUrl(product.images);

  const relatedProducts = await db.query.products.findMany({
    where: (p, { and, eq, ne }) =>
      and(eq(p.subcategoryId, product.subcategoryId), eq(p.status, "published"), ne(p.id, product.id)),
    with: { images: true, variants: true },
    limit: 4,
  });

  // Product structured data (JSON-LD) — not one of the brief's literal
  // four SEO items (Metadata API / OG tags / robots.txt / sitemap.xml),
  // but standard practice for "SEO for products" specifically: it's what
  // lets Google show price and stock availability directly in search
  // results rather than just a title/description.
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    description: product.description ?? undefined,
    image: primaryImage ? [primaryImage] : undefined,
    offers: product.variants.map((variant) => ({
      "@type": "Offer",
      sku: variant.sku,
      price: variant.salePrice ?? variant.price,
      priceCurrency: "BDT",
      availability:
        variant.stock > 0 ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
    })),
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <nav className="mb-6 text-sm text-neutral-500">
        <Link href={`/${product.category.slug}`} className="hover:text-neutral-900">
          {product.category.name}
        </Link>
        <span className="mx-2">/</span>
        <span>{product.subcategory.name}</span>
      </nav>

      <div className="grid gap-10 lg:grid-cols-2">
        <ProductGallery images={product.images} productName={product.name} />
        <ProductPurchasePanel
          productId={product.id}
          productName={product.name}
          productSlug={product.slug}
          primaryImage={primaryImage}
          variants={product.variants}
        />
      </div>

      {product.description && (
        <div className="mt-12 max-w-3xl border-t border-neutral-200 pt-8">
          <h2 className="text-sm font-semibold text-neutral-900">Description</h2>
          <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-neutral-600">
            {product.description}
          </p>
        </div>
      )}

      {relatedProducts.length > 0 && (
        <div className="mt-16 border-t border-neutral-200 pt-10">
          <h2 className="text-xl font-semibold tracking-tight text-neutral-900">
            You might also like
          </h2>
          <div className="mt-6">
            <ProductGrid products={relatedProducts.map(toGridProduct)} />
          </div>
        </div>
      )}
    </div>
  );
}
