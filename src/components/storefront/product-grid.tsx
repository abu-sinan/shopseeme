import { ProductCard } from "./product-card";
import type { VariantPriceInput } from "@/lib/product-display";

type GridProduct = {
  id: string;
  slug: string;
  name: string;
  image: string | null;
  variants: VariantPriceInput[];
};

export function ProductGrid({
  products,
  emptyMessage = "No products found.",
}: {
  products: GridProduct[];
  emptyMessage?: string;
}) {
  if (products.length === 0) {
    return (
      <div className="flex h-40 items-center justify-center rounded-lg border border-dashed border-neutral-300 text-sm text-neutral-500">
        {emptyMessage}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 lg:grid-cols-4">
      {products.map((product) => (
        <ProductCard
          key={product.id}
          slug={product.slug}
          name={product.name}
          image={product.image}
          variants={product.variants}
        />
      ))}
    </div>
  );
}
