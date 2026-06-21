"use client";

import { useEffect, useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { categorySchema, type CategoryInput } from "@/lib/validations/category";
import { createCategory, updateCategory } from "./actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { categories } from "@/db/schema/catalog";

type Category = typeof categories.$inferSelect;

function slugify(value: string) {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

export function CategoryFormDialog({
  open,
  onOpenChange,
  mode,
  category,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode: "create" | "edit";
  category?: Category;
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
  } = useForm<CategoryInput>({
    resolver: zodResolver(categorySchema),
    defaultValues: { name: "", slug: "", code: "", sortOrder: 0, description: "", image: "" },
  });

  useEffect(() => {
    if (open) {
      reset({
        name: category?.name ?? "",
        slug: category?.slug ?? "",
        code: category?.code ?? "",
        sortOrder: category?.sortOrder ?? 0,
        description: category?.description ?? "",
        image: category?.image ?? "",
      });
      setSlugTouched(mode === "edit");
    }
  }, [open, category, mode, reset]);

  const name = watch("name");
  useEffect(() => {
    if (!slugTouched) {
      setValue("slug", slugify(name || ""));
    }
  }, [name, slugTouched, setValue]);

  function onSubmit(data: CategoryInput) {
    if (mode === "edit" && !category) return;
    startTransition(async () => {
      const result =
        mode === "create" ? await createCategory(data) : await updateCategory(category!.id, data);

      if (result.success) {
        toast.success(mode === "create" ? "Category created" : "Category updated");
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
          <DialogTitle>{mode === "create" ? "New category" : "Edit category"}</DialogTitle>
          <DialogDescription>
            {mode === "create"
              ? "Add a new top-level category."
              : "Update this category's details."}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="name">Name</Label>
            <Input id="name" {...register("name")} placeholder="e.g. Men" />
            {errors.name && <p className="text-sm text-red-600">{errors.name.message}</p>}
          </div>

          <div className="space-y-2">
            <Label htmlFor="slug">Slug</Label>
            <Input
              id="slug"
              {...register("slug", { onChange: () => setSlugTouched(true) })}
              placeholder="e.g. men"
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
              placeholder="e.g. MEN"
              maxLength={10}
              className="uppercase"
            />
            <p className="text-xs text-neutral-500">
              Used in product SKUs (e.g. SSM-MEN-TSH-001-BLK-M). Can't be changed once products
              exist without regenerating their SKUs.
            </p>
            {errors.code && <p className="text-sm text-red-600">{errors.code.message}</p>}
          </div>

          <div className="space-y-2">
            <Label htmlFor="sortOrder">Display order</Label>
            <Input
              id="sortOrder"
              type="number"
              step={1}
              {...register("sortOrder", { valueAsNumber: true })}
              placeholder="0"
            />
            <p className="text-xs text-neutral-500">
              Controls order in the navbar, footer, and homepage — lower numbers show first.
            </p>
            {errors.sortOrder && (
              <p className="text-sm text-red-600">{errors.sortOrder.message}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="description">Description</Label>
            <Textarea id="description" {...register("description")} rows={3} />
          </div>

          <div className="space-y-2">
            <Label htmlFor="image">Image URL</Label>
            <Input id="image" {...register("image")} placeholder="https://..." />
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
