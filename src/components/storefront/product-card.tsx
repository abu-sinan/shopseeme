import Link from "next/link";
import Image from "next/image";
import { getDisplayPrice, type VariantPriceInput } from "@/lib/product-display";
import { formatCurrency } from "@/lib/utils";

type ProductCardProps = {
  slug: string;
  name: string;
  image: string | null;
  variants: VariantPriceInput[];
};

export function ProductCard({ slug, name, image, variants }: ProductCardProps) {
  const display = getDisplayPrice(variants);

  return (
    <Link href={`/product/${slug}`} className="group block">
      <div className="relative aspect-[3/4] overflow-hidden rounded-lg bg-neutral-100">
        {image ? (
          <Image
            src={image}
            alt={name}
            fill
            className="object-cover transition-transform duration-500 group-hover:scale-105"
            sizes="(min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw"
          />
        ) : (
          <div className="flex h-full items-center justify-center text-sm text-neutral-400">
            No image
          </div>
        )}
        {display?.hasSale && (
          <span className="absolute left-3 top-3 rounded-full bg-red-600 px-2.5 py-1 text-xs font-medium text-white">
            Sale
          </span>
        )}
      </div>
      <div className="mt-3 space-y-1">
        <h3 className="text-sm font-medium text-neutral-900">{name}</h3>
        {display && (
          <p className="text-sm">
            {display.hasSale && (
              <span className="mr-2 text-neutral-400 line-through">
                {formatCurrency(display.originalMin)}
              </span>
            )}
            <span className={display.hasSale ? "font-medium text-red-600" : "text-neutral-700"}>
              {display.isRange ? "From " : ""}
              {formatCurrency(display.min)}
            </span>
          </p>
        )}
      </div>
    </Link>
  );
}
