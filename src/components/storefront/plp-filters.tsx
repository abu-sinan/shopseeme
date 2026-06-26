"use client";

import { useCallback, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Filter, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";

type Subcategory = { id: string; name: string; slug: string };

export function PlpFilters({
  subcategories,
  availableSizes,
  availableColors,
}: {
  subcategories: Subcategory[];
  availableSizes: string[];
  availableColors: string[];
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [mobileOpen, setMobileOpen] = useState(false);

  const selectedSubcategory = searchParams.get("subcategory");
  const selectedSizes = searchParams.get("size")?.split(",").filter(Boolean) ?? [];
  const selectedColors = searchParams.get("color")?.split(",").filter(Boolean) ?? [];
  const sort = searchParams.get("sort") ?? "newest";
  const [minPrice, setMinPrice] = useState(searchParams.get("minPrice") ?? "");
  const [maxPrice, setMaxPrice] = useState(searchParams.get("maxPrice") ?? "");

  const pushParams = useCallback(
    (updates: Record<string, string | null>) => {
      const params = new URLSearchParams(searchParams.toString());
      for (const [key, value] of Object.entries(updates)) {
        if (value === null || value === "") params.delete(key);
        else params.set(key, value);
      }
      router.push(`${pathname}?${params.toString()}`, { scroll: false });
    },
    [pathname, router, searchParams]
  );

  function toggleListParam(key: "size" | "color", value: string, current: string[]) {
    const next = current.includes(value) ? current.filter((v) => v !== value) : [...current, value];
    pushParams({ [key]: next.length ? next.join(",") : null });
  }

  function applyPriceRange() {
    pushParams({ minPrice: minPrice || null, maxPrice: maxPrice || null });
  }

  const activeFilterCount = [
    selectedSubcategory ? 1 : 0,
    selectedSizes.length,
    selectedColors.length,
    minPrice || maxPrice ? 1 : 0,
  ].reduce((a, b) => a + b, 0);

  const hasActiveFilters = activeFilterCount > 0;

  function clearAll() {
    setMinPrice("");
    setMaxPrice("");
    router.push(pathname, { scroll: false });
  }

  const filterContent = (
    <div className="space-y-6">
      {/* Sort */}
      <div className="space-y-2">
        <span className="text-sm font-medium text-neutral-900">Sort by</span>
        <Select
          value={sort}
          onValueChange={(value) => pushParams({ sort: value === "newest" ? null : value })}
        >
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="newest">Newest</SelectItem>
            <SelectItem value="price-asc">Price: Low to High</SelectItem>
            <SelectItem value="price-desc">Price: High to Low</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Subcategory */}
      {subcategories.length > 0 && (
        <div className="space-y-2">
          <span className="text-sm font-medium text-neutral-900">Subcategory</span>
          <div className="flex flex-wrap gap-2">
            {subcategories.map((sub) => (
              <button
                key={sub.id}
                type="button"
                onClick={() =>
                  pushParams({ subcategory: selectedSubcategory === sub.slug ? null : sub.slug })
                }
                className={cn(
                  "rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
                  selectedSubcategory === sub.slug
                    ? "border-neutral-900 bg-neutral-900 text-white"
                    : "border-neutral-300 text-neutral-700 hover:border-neutral-900"
                )}
              >
                {sub.name}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Size */}
      {availableSizes.length > 0 && (
        <div className="space-y-2">
          <span className="text-sm font-medium text-neutral-900">Size</span>
          <div className="flex flex-wrap gap-2">
            {availableSizes.map((size) => (
              <button
                key={size}
                type="button"
                onClick={() => toggleListParam("size", size, selectedSizes)}
                className={cn(
                  "min-w-9 rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors",
                  selectedSizes.includes(size)
                    ? "border-neutral-900 bg-neutral-900 text-white"
                    : "border-neutral-300 text-neutral-700 hover:border-neutral-900"
                )}
              >
                {size}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Color */}
      {availableColors.length > 0 && (
        <div className="space-y-2">
          <span className="text-sm font-medium text-neutral-900">Color</span>
          <div className="flex flex-wrap gap-2">
            {availableColors.map((color) => (
              <button
                key={color}
                type="button"
                onClick={() => toggleListParam("color", color, selectedColors)}
                className={cn(
                  "rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
                  selectedColors.includes(color)
                    ? "border-neutral-900 bg-neutral-900 text-white"
                    : "border-neutral-300 text-neutral-700 hover:border-neutral-900"
                )}
              >
                {color}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Price */}
      <div className="space-y-2">
        <span className="text-sm font-medium text-neutral-900">Price (৳)</span>
        <div className="flex items-center gap-2">
          <input
            type="number"
            min={0}
            placeholder="Min"
            value={minPrice}
            onChange={(e) => setMinPrice(e.target.value)}
            onBlur={applyPriceRange}
            onKeyDown={(e) => e.key === "Enter" && applyPriceRange()}
            className="w-full rounded-md border border-neutral-300 px-2.5 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-neutral-900"
          />
          <span className="text-neutral-400">–</span>
          <input
            type="number"
            min={0}
            placeholder="Max"
            value={maxPrice}
            onChange={(e) => setMaxPrice(e.target.value)}
            onBlur={applyPriceRange}
            onKeyDown={(e) => e.key === "Enter" && applyPriceRange()}
            className="w-full rounded-md border border-neutral-300 px-2.5 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-neutral-900"
          />
        </div>
      </div>

      {hasActiveFilters && (
        <Button type="button" variant="outline" size="sm" onClick={clearAll} className="w-full">
          <X className="mr-2 h-3.5 w-3.5" />
          Clear {activeFilterCount} filter{activeFilterCount > 1 ? "s" : ""}
        </Button>
      )}
    </div>
  );

  return (
    <>
      {/* ── Mobile toggle button ── */}
      <div className="lg:hidden">
        <button
          type="button"
          onClick={() => setMobileOpen((v) => !v)}
          className="flex items-center gap-2 rounded-lg border border-neutral-300 bg-white px-4 py-2.5 text-sm font-medium text-neutral-700 hover:bg-neutral-50"
        >
          <Filter className="h-4 w-4" />
          Filters
          {activeFilterCount > 0 && (
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-neutral-900 text-[10px] text-white">
              {activeFilterCount}
            </span>
          )}
        </button>

        {/* Inline panel — expands below the button on mobile */}
        {mobileOpen && (
          <div className="mt-4 rounded-lg border border-neutral-200 bg-white p-4">
            {filterContent}
          </div>
        )}
      </div>

      {/* ── Desktop sidebar ── */}
      <aside className="hidden lg:block">{filterContent}</aside>
    </>
  );
}
