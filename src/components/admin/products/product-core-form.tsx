"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { productSchema, type ProductInput } from "@/lib/validations/product";
import { createProduct, updateProduct } from "@/app/admin/products/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type {
  categories as categoriesTable,
  subcategories as subcategoriesTable,
  products as productsTable,
} from "@/db/schema/catalog";

type Category = typeof categoriesTable.$inferSelect;
type Subcategory = typeof subcategoriesTable.$inferSelect;
type Product = typeof productsTable.$inferSelect;

function slugify(value: string) {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

export function ProductCoreForm({
  mode,
  product,
  categories,
  subcategories,
}: {
  mode: "create" | "edit";
  product?: Product;
  categories: Category[];
  subcategories: Subcategory[];
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [slugTouched, setSlugTouched] = useState(mode === "edit");

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors },
  } = useForm<ProductInput>({
    resolver: zodResolver(productSchema),
    defaultValues: {
      name: product?.name ?? "",
      slug: product?.slug ?? "",
      description: product?.description ?? "",
      categoryId: product?.categoryId ?? "",
      subcategoryId: product?.subcategoryId ?? "",
      featured: product?.featured ?? false,
      newArrival: product?.newArrival ?? false,
      status: product?.status ?? "draft",
      metaTitle: product?.metaTitle ?? "",
      metaDescription: product?.metaDescription ?? "",
    },
  });

  const name = watch("name");
  useEffect(() => {
    if (!slugTouched) setValue("slug", slugify(name || ""));
  }, [name, slugTouched, setValue]);

  const categoryId = watch("categoryId");
  const filteredSubcategories = useMemo(
    () => subcategories.filter((s) => s.categoryId === categoryId),
    [subcategories, categoryId]
  );

  function onSubmit(data: ProductInput) {
    startTransition(async () => {
      if (mode === "create") {
        const result = await createProduct(data);
        if (result.success) {
          toast.success("Product created — now add images and variants");
          router.push(`/admin/products/${result.id}/edit`);
        } else {
          toast.error(result.error);
        }
      } else {
        const result = await updateProduct(product!.id, data);
        if (result.success) {
          toast.success("Product updated");
          router.refresh();
        } else {
          toast.error(result.error);
        }
      }
    });
  }

  return (
    <form
      onSubmit={handleSubmit(onSubmit)}
      className="space-y-5 rounded-lg border border-neutral-200 bg-white p-6"
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="name">Name</Label>
          <Input id="name" {...register("name")} placeholder="e.g. Black Oversized T-Shirt" />
          {errors.name && <p className="text-sm text-red-600">{errors.name.message}</p>}
        </div>
        <div className="space-y-2">
          <Label htmlFor="slug">Slug</Label>
          <Input id="slug" {...register("slug", { onChange: () => setSlugTouched(true) })} />
          {errors.slug && <p className="text-sm text-red-600">{errors.slug.message}</p>}
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="description">Description</Label>
        <Textarea id="description" rows={4} {...register("description")} />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label>Category</Label>
          <Select
            value={categoryId}
            onValueChange={(value) => {
              setValue("categoryId", value, { shouldValidate: true });
              setValue("subcategoryId", "", { shouldValidate: true });
            }}
          >
            <SelectTrigger>
              <SelectValue placeholder="Select a category" />
            </SelectTrigger>
            <SelectContent>
              {categories.map((c) => (
                <SelectItem key={c.id} value={c.id}>
                  {c.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {errors.categoryId && <p className="text-sm text-red-600">{errors.categoryId.message}</p>}
        </div>
        <div className="space-y-2">
          <Label>Subcategory</Label>
          <Select
            value={watch("subcategoryId")}
            onValueChange={(value) => setValue("subcategoryId", value, { shouldValidate: true })}
            disabled={!categoryId}
          >
            <SelectTrigger>
              <SelectValue placeholder={categoryId ? "Select a subcategory" : "Pick a category first"} />
            </SelectTrigger>
            <SelectContent>
              {filteredSubcategories.map((s) => (
                <SelectItem key={s.id} value={s.id}>
                  {s.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {errors.subcategoryId && (
            <p className="text-sm text-red-600">{errors.subcategoryId.message}</p>
          )}
        </div>
      </div>

      <div className="flex flex-wrap gap-6">
        <label className="flex items-center gap-2 text-sm text-neutral-700">
          <Checkbox
            checked={watch("featured")}
            onCheckedChange={(checked) => setValue("featured", checked === true)}
          />
          Featured
        </label>
        <label className="flex items-center gap-2 text-sm text-neutral-700">
          <Checkbox
            checked={watch("newArrival")}
            onCheckedChange={(checked) => setValue("newArrival", checked === true)}
          />
          New arrival
        </label>
      </div>

      {mode === "edit" && (
        <div className="space-y-2 sm:max-w-xs">
          <Label>Status</Label>
          <Select
            value={watch("status")}
            onValueChange={(value) =>
              setValue("status", value as ProductInput["status"], { shouldValidate: true })
            }
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="draft">Draft</SelectItem>
              <SelectItem value="published">Published</SelectItem>
              <SelectItem value="archived">Archived</SelectItem>
            </SelectContent>
          </Select>
          <p className="text-xs text-neutral-500">
            Publishing requires at least one image and one variant.
          </p>
        </div>
      )}

      <details className="rounded-md border border-neutral-200 p-4">
        <summary className="cursor-pointer text-sm font-medium text-neutral-700">
          SEO (optional)
        </summary>
        <div className="mt-4 space-y-4">
          <div className="space-y-2">
            <Label htmlFor="metaTitle">Meta title</Label>
            <Input id="metaTitle" {...register("metaTitle")} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="metaDescription">Meta description</Label>
            <Textarea id="metaDescription" rows={2} {...register("metaDescription")} />
          </div>
        </div>
      </details>

      <div className="flex justify-end">
        <Button type="submit" disabled={isPending}>
          {isPending ? "Saving..." : mode === "create" ? "Create product" : "Save changes"}
        </Button>
      </div>
    </form>
  );
}
