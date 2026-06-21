"use client";

import { useEffect, useTransition } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { productVariantSchema, type ProductVariantInput } from "@/lib/validations/product";
import { createVariant, updateVariant } from "@/app/admin/products/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { productVariants as productVariantsTable } from "@/db/schema/catalog";

type Variant = typeof productVariantsTable.$inferSelect;

export function VariantFormDialog({
  open,
  onOpenChange,
  mode,
  productId,
  variant,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode: "create" | "edit";
  productId: string;
  variant?: Variant;
}) {
  const [isPending, startTransition] = useTransition();

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ProductVariantInput>({
    resolver: zodResolver(productVariantSchema),
    defaultValues: { size: "", color: "", colorHex: "", stock: 0, price: 0, salePrice: undefined },
  });

  useEffect(() => {
    if (open) {
      reset({
        size: variant?.size ?? "",
        color: variant?.color ?? "",
        colorHex: variant?.colorHex ?? "",
        stock: variant?.stock ?? 0,
        price: variant ? Number(variant.price) : 0,
        salePrice: variant?.salePrice ? Number(variant.salePrice) : undefined,
      });
    }
  }, [open, variant, reset]);

  function onSubmit(data: ProductVariantInput) {
    startTransition(async () => {
      const result =
        mode === "create"
          ? await createVariant(productId, data)
          : await updateVariant(variant!.id, productId, data);

      if (result.success) {
        toast.success(mode === "create" ? "Variant added" : "Variant updated");
        onOpenChange(false);
      } else {
        toast.error(result.error);
      }
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{mode === "create" ? "Add variant" : "Edit variant"}</DialogTitle>
          <DialogDescription>
            The SKU is generated automatically from the category, subcategory, color, and size.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="color">Color</Label>
              <Input id="color" {...register("color")} placeholder="e.g. Black" />
              {errors.color && <p className="text-sm text-red-600">{errors.color.message}</p>}
            </div>
            <div className="space-y-2">
              <Label htmlFor="size">Size</Label>
              <Input id="size" {...register("size")} placeholder="e.g. Medium" />
              {errors.size && <p className="text-sm text-red-600">{errors.size.message}</p>}
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="colorHex">Swatch color (optional)</Label>
            <Input id="colorHex" {...register("colorHex")} placeholder="#1a1a1a" />
            {errors.colorHex && <p className="text-sm text-red-600">{errors.colorHex.message}</p>}
          </div>

          <div className="grid grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label htmlFor="stock">Stock</Label>
              <Input
                id="stock"
                type="number"
                min={0}
                step={1}
                {...register("stock", { valueAsNumber: true })}
              />
              {errors.stock && <p className="text-sm text-red-600">{errors.stock.message}</p>}
            </div>
            <div className="space-y-2">
              <Label htmlFor="price">Price</Label>
              <Input
                id="price"
                type="number"
                min={0}
                step={0.01}
                {...register("price", { valueAsNumber: true })}
              />
              {errors.price && <p className="text-sm text-red-600">{errors.price.message}</p>}
            </div>
            <div className="space-y-2">
              <Label htmlFor="salePrice">Sale price</Label>
              <Input
                id="salePrice"
                type="number"
                min={0}
                step={0.01}
                {...register("salePrice", {
                  setValueAs: (value) => (value === "" ? undefined : Number(value)),
                })}
              />
              {errors.salePrice && (
                <p className="text-sm text-red-600">{errors.salePrice.message}</p>
              )}
            </div>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending ? "Saving..." : mode === "create" ? "Add variant" : "Save changes"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
