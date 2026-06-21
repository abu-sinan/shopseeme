export type VariantPriceInput = { price: string; salePrice: string | null };

export type DisplayPrice = {
  min: number;
  max: number;
  isRange: boolean;
  hasSale: boolean;
  originalMin: number;
};

export function getDisplayPrice(variants: VariantPriceInput[]): DisplayPrice | null {
  if (!variants.length) return null;

  const effective = variants.map((v) => Number(v.salePrice ?? v.price));
  const originals = variants.map((v) => Number(v.price));

  return {
    min: Math.min(...effective),
    max: Math.max(...effective),
    isRange: Math.min(...effective) !== Math.max(...effective),
    hasSale: variants.some((v) => v.salePrice !== null),
    originalMin: Math.min(...originals),
  };
}

type ImageLike = { url: string; isPrimary: boolean };

/** Picks the primary image (or first available) for grid/card display. */
export function getPrimaryImageUrl(images: ImageLike[]): string | null {
  return images.find((i) => i.isPrimary)?.url ?? images[0]?.url ?? null;
}

export function toGridProduct<T extends { id: string; slug: string; name: string }>(
  product: T & { images: ImageLike[]; variants: VariantPriceInput[] }
) {
  return {
    id: product.id,
    slug: product.slug,
    name: product.name,
    image: getPrimaryImageUrl(product.images),
    variants: product.variants,
  };
}
