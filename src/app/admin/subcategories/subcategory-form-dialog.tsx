"use client";

import { useEffect, useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { subcategorySchema, type SubcategoryInput } from "@/lib/validations/subcategory";
import { createSubcategory, updateSubcategory } from "./actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type {
  categories as categoriesTable,
  subcategories as subcategoriesTable,
} from "@/db/schema/catalog";

type Category = typeof categoriesTable.$inferSelect;
type Subcategory = typeof subcategoriesTable.$inferSelect;

function slugify(value: string) {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

export function SubcategoryFormDialog({
  open,
  onOpenChange,
  mode,
  subcategory,
  categories,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode: "create" | "edit";
  subcategory?: Subcategory;
  categories: Category[];
}) {
  const [isPending, startTransition] = useTransition();
  const [slugTouched, setSlugTouched] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { errors },
  } = useForm<SubcategoryInput>({
    resolver: zodResolver(subcategorySchema),
    defaultValues: { categoryId: "", name: "", slug: "", code: "" },
  });

  useEffect(() => {
    if (open) {
      reset({
        categoryId: subcategory?.categoryId ?? "",
        name: subcategory?.name ?? "",
        slug: subcategory?.slug ?? "",
        code: subcategory?.code ?? "",
      });
      setSlugTouched(mode === "edit");
    }
  }, [open, subcategory, mode, reset]);

  const name = watch("name");
  useEffect(() => {
    if (!slugTouched) {
      setValue("slug", slugify(name || ""));
    }
  }, [name, slugTouched, setValue]);

  function onSubmit(data: SubcategoryInput) {
    if (mode === "edit" && !subcategory) return;
    startTransition(async () => {
      const result =
        mode === "create"
          ? await createSubcategory(data)
          : await updateSubcategory(subcategory!.id, data);

      if (result.success) {
        toast.success(mode === "create" ? "Subcategory created" : "Subcategory updated");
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
          <DialogTitle>{mode === "create" ? "New subcategory" : "Edit subcategory"}</DialogTitle>
          <DialogDescription>
            {mode === "create"
              ? "Add a subcategory under a category."
              : "Update this subcategory."}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="categoryId">Category</Label>
            <Select
              value={watch("categoryId")}
              onValueChange={(value) => setValue("categoryId", value, { shouldValidate: true })}
            >
              <SelectTrigger id="categoryId">
                <SelectValue placeholder="Select a category" />
              </SelectTrigger>
              <SelectContent>
                {categories.map((cat) => (
                  <SelectItem key={cat.id} value={cat.id}>
                    {cat.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {errors.categoryId && (
              <p className="text-sm text-red-600">{errors.categoryId.message}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="name">Name</Label>
            <Input id="name" {...register("name")} placeholder="e.g. T-Shirt" />
            {errors.name && <p className="text-sm text-red-600">{errors.name.message}</p>}
          </div>

          <div className="space-y-2">
            <Label htmlFor="slug">Slug</Label>
            <Input
              id="slug"
              {...register("slug", { onChange: () => setSlugTouched(true) })}
              placeholder="e.g. t-shirt"
            />
            {errors.slug && <p className="text-sm text-red-600">{errors.slug.message}</p>}
          </div>

          <div className="space-y-2">
            <Label htmlFor="code">SKU code</Label>
            <Input
              id="code"
              {...register("code", {
                onChange: (e) => {
                  e.target.value = e.target.value.toUpperCase();
                },
              })}
              placeholder="e.g. TSH"
              maxLength={10}
              className="uppercase"
            />
            <p className="text-xs text-neutral-500">
              Used in product SKUs (e.g. SSM-MEN-TSH-001-BLK-M). Only needs to be unique within
              this category.
            </p>
            {errors.code && <p className="text-sm text-red-600">{errors.code.message}</p>}
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending ? "Saving..." : mode === "create" ? "Create" : "Save changes"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
