"use client";

import { useRef, useState, useTransition } from "react";
import Image from "next/image";
import { toast } from "sonner";
import { Star, Trash2, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { uploadProductImage, deleteProductImage, setPrimaryImage } from "@/app/admin/products/actions";
import type { productImages as productImagesTable } from "@/db/schema/catalog";

type ProductImage = typeof productImagesTable.$inferSelect;

export function ImageManager({
  productId,
  images,
}: {
  productId: string;
  images: ProductImage[];
}) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isPending, startTransition] = useTransition();
  const [pendingId, setPendingId] = useState<string | null>(null);

  function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      toast.error("Please choose an image file");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error("Image must be smaller than 5MB");
      return;
    }

    const formData = new FormData();
    formData.append("file", file);

    startTransition(async () => {
      const result = await uploadProductImage(productId, formData);
      if (result.success) {
        toast.success("Image uploaded");
      } else {
        toast.error(result.error);
      }
      if (fileInputRef.current) fileInputRef.current.value = "";
    });
  }

  function handleSetPrimary(imageId: string) {
    setPendingId(imageId);
    startTransition(async () => {
      const result = await setPrimaryImage(imageId, productId);
      if (!result.success) toast.error(result.error);
      setPendingId(null);
    });
  }

  function handleDelete(imageId: string) {
    setPendingId(imageId);
    startTransition(async () => {
      const result = await deleteProductImage(imageId, productId);
      if (result.success) {
        toast.success("Image removed");
      } else {
        toast.error(result.error);
      }
      setPendingId(null);
    });
  }

  return (
    <div className="space-y-4 rounded-lg border border-neutral-200 bg-white p-6">
      <div className="flex items-center justify-between">
        <h2 className="text-base font-semibold text-neutral-900">Images</h2>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={isPending}
          onClick={() => fileInputRef.current?.click()}
        >
          <Upload className="mr-2 h-4 w-4" />
          {isPending && !pendingId ? "Uploading..." : "Upload image"}
        </Button>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={handleFileSelect}
        />
      </div>

      {images.length === 0 ? (
        <p className="text-sm text-neutral-500">
          No images yet. Upload at least one before publishing.
        </p>
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4">
          {images.map((image) => (
            <div
              key={image.id}
              className="group relative aspect-square overflow-hidden rounded-md border border-neutral-200"
            >
              <Image src={image.url} alt={image.altText ?? ""} fill className="object-cover" sizes="200px" />
              {image.isPrimary && (
                <span className="absolute left-2 top-2 rounded-full bg-neutral-900 px-2 py-0.5 text-xs text-white">
                  Primary
                </span>
              )}
              <div className="absolute inset-0 flex items-end justify-end gap-1 bg-black/0 p-2 opacity-0 transition-opacity group-hover:bg-black/20 group-hover:opacity-100">
                {!image.isPrimary && (
                  <Button
                    type="button"
                    size="icon"
                    variant="outline"
                    className="h-8 w-8 bg-white"
                    disabled={isPending && pendingId === image.id}
                    onClick={() => handleSetPrimary(image.id)}
                    title="Set as primary"
                  >
                    <Star className="h-4 w-4" />
                  </Button>
                )}
                <Button
                  type="button"
                  size="icon"
                  variant="destructive"
                  className="h-8 w-8"
                  disabled={isPending && pendingId === image.id}
                  onClick={() => handleDelete(image.id)}
                  title="Delete"
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
