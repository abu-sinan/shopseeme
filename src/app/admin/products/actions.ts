"use server";

import { revalidatePath } from "next/cache";
import { and, count, eq, sql } from "drizzle-orm";
import { nanoid } from "nanoid";
import { db } from "@/db";
import { products, productVariants, productImages, categories, subcategories } from "@/db/schema/catalog";
import { productSchema, productVariantSchema } from "@/lib/validations/product";
import { requireAdmin } from "@/lib/require-admin";
import { generateSku } from "@/lib/sku";
import { supabaseAdmin, PRODUCT_IMAGES_BUCKET } from "@/lib/supabase/server";

export type ActionResult = { success: true } | { success: false; error: string };

// ---------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------

async function getNextProductNumber(categoryId: string, subcategoryId: string): Promise<number> {
  const [{ maxNumber }] = await db
    .select({ maxNumber: sql<number>`coalesce(max(${products.productNumber}), 0)` })
    .from(products)
    .where(and(eq(products.categoryId, categoryId), eq(products.subcategoryId, subcategoryId)));
  return (maxNumber ?? 0) + 1;
}

function storagePathFromPublicUrl(url: string): string | null {
  const marker = `/${PRODUCT_IMAGES_BUCKET}/`;
  const index = url.indexOf(marker);
  return index === -1 ? null : url.slice(index + marker.length);
}

// ---------------------------------------------------------------------
// Product core CRUD
// ---------------------------------------------------------------------

export async function createProduct(input: unknown): Promise<ActionResult & { id?: string }> {
  await requireAdmin();

  const parsed = productSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? "Invalid input" };
  }

  const subcategory = await db.query.subcategories.findFirst({
    where: eq(subcategories.id, parsed.data.subcategoryId),
  });
  if (!subcategory || subcategory.categoryId !== parsed.data.categoryId) {
    return { success: false, error: "Subcategory doesn't belong to the selected category" };
  }

  const existingSlug = await db.query.products.findFirst({
    where: eq(products.slug, parsed.data.slug),
  });
  if (existingSlug) {
    return { success: false, error: "A product with this slug already exists" };
  }

  const productNumber = await getNextProductNumber(parsed.data.categoryId, parsed.data.subcategoryId);

  try {
    const [created] = await db
      .insert(products)
      .values({
        name: parsed.data.name,
        slug: parsed.data.slug,
        description: parsed.data.description || null,
        categoryId: parsed.data.categoryId,
        subcategoryId: parsed.data.subcategoryId,
        productNumber,
        featured: parsed.data.featured,
        newArrival: parsed.data.newArrival,
        // Always created as draft regardless of what the client sends —
        // there's nowhere for images/variants to exist yet at this point,
        // so "published" wouldn't be a meaningful state. Publishing is
        // enforced (and validated) in updateProduct below.
        status: "draft",
        metaTitle: parsed.data.metaTitle || null,
        metaDescription: parsed.data.metaDescription || null,
      })
      .returning();

    revalidatePath("/admin/products");
    return { success: true, id: created.id };
  } catch (err) {
    const code = (err as { code?: string }).code;
    if (code === "23505") {
      return { success: false, error: "That product number was just taken — please try again." };
    }
    console.error("createProduct failed:", err);
    return { success: false, error: "Something went wrong. Please try again." };
  }
}

export async function updateProduct(id: string, input: unknown): Promise<ActionResult> {
  await requireAdmin();

  const parsed = productSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? "Invalid input" };
  }

  const existingProduct = await db.query.products.findFirst({ where: eq(products.id, id) });
  if (!existingProduct) {
    return { success: false, error: "Product not found" };
  }

  const subcategory = await db.query.subcategories.findFirst({
    where: eq(subcategories.id, parsed.data.subcategoryId),
  });
  if (!subcategory || subcategory.categoryId !== parsed.data.categoryId) {
    return { success: false, error: "Subcategory doesn't belong to the selected category" };
  }

  const existingSlug = await db.query.products.findFirst({
    where: eq(products.slug, parsed.data.slug),
  });
  if (existingSlug && existingSlug.id !== id) {
    return { success: false, error: "A product with this slug already exists" };
  }

  if (parsed.data.status === "published") {
    const [[imageCountRow], [variantCountRow]] = await Promise.all([
      db.select({ value: count() }).from(productImages).where(eq(productImages.productId, id)),
      db.select({ value: count() }).from(productVariants).where(eq(productVariants.productId, id)),
    ]);
    if ((imageCountRow?.value ?? 0) === 0) {
      return { success: false, error: "Add at least one image before publishing" };
    }
    if ((variantCountRow?.value ?? 0) === 0) {
      return { success: false, error: "Add at least one variant before publishing" };
    }
  }

  const categoryChanged =
    parsed.data.categoryId !== existingProduct.categoryId ||
    parsed.data.subcategoryId !== existingProduct.subcategoryId;

  let productNumber = existingProduct.productNumber;
  let regenerateSkus = false;

  if (categoryChanged) {
    productNumber = await getNextProductNumber(parsed.data.categoryId, parsed.data.subcategoryId);
    regenerateSkus = true;
  }

  try {
    await db.transaction(async (tx) => {
      await tx
        .update(products)
        .set({
          name: parsed.data.name,
          slug: parsed.data.slug,
          description: parsed.data.description || null,
          categoryId: parsed.data.categoryId,
          subcategoryId: parsed.data.subcategoryId,
          productNumber,
          featured: parsed.data.featured,
          newArrival: parsed.data.newArrival,
          status: parsed.data.status,
          metaTitle: parsed.data.metaTitle || null,
          metaDescription: parsed.data.metaDescription || null,
          updatedAt: new Date(),
        })
        .where(eq(products.id, id));

      // Category/subcategory changed -> the product moved to a different
      // SKU "namespace" (new code segments, new product number), so every
      // existing variant's SKU is stale and must be recomputed.
      if (regenerateSkus) {
        const [category] = await tx
          .select()
          .from(categories)
          .where(eq(categories.id, parsed.data.categoryId));
        const variants = await tx
          .select()
          .from(productVariants)
          .where(eq(productVariants.productId, id));

        for (const variant of variants) {
          const sku = generateSku({
            categoryCode: category.code,
            subcategoryCode: subcategory.code,
            productNumber,
            color: variant.color ?? "",
            size: variant.size ?? "",
          });
          await tx.update(productVariants).set({ sku }).where(eq(productVariants.id, variant.id));
        }
      }
    });
  } catch (err) {
    const code = (err as { code?: string }).code;
    if (code === "23505") {
      return {
        success: false,
        error: "A conflicting product number or SKU was generated — please try again.",
      };
    }
    console.error("updateProduct failed:", err);
    return { success: false, error: "Something went wrong. Please try again." };
  }

  revalidatePath("/admin/products");
  revalidatePath(`/admin/products/${id}/edit`);
  return { success: true };
}

export async function deleteProduct(id: string): Promise<ActionResult> {
  await requireAdmin();

  const images = await db.query.productImages.findMany({
    where: eq(productImages.productId, id),
  });

  try {
    // Variants and images cascade-delete at the DB level (ON DELETE
    // CASCADE). order_items.productVariantId is ON DELETE SET NULL, so
    // past orders keep their snapshotted name/sku/price and aren't
    // affected by deleting the product.
    await db.delete(products).where(eq(products.id, id));
  } catch (err) {
    const code = (err as { code?: string }).code;
    if (code === "23503") {
      return { success: false, error: "Can't delete this product — it's still referenced elsewhere." };
    }
    console.error("deleteProduct failed:", err);
    return { success: false, error: "Something went wrong. Please try again." };
  }

  const paths = images
    .map((img) => storagePathFromPublicUrl(img.url))
    .filter((p): p is string => !!p);
  if (paths.length) {
    const { error } = await supabaseAdmin.storage.from(PRODUCT_IMAGES_BUCKET).remove(paths);
    if (error) console.error("Failed to remove storage objects on product delete:", error);
  }

  revalidatePath("/admin/products");
  return { success: true };
}

// ---------------------------------------------------------------------
// Images
// ---------------------------------------------------------------------

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

export async function uploadProductImage(productId: string, formData: FormData): Promise<ActionResult> {
  await requireAdmin();

  const file = formData.get("file");
  if (!(file instanceof File)) {
    return { success: false, error: "No file provided" };
  }
  if (!file.type.startsWith("image/")) {
    return { success: false, error: "File must be an image" };
  }
  if (file.size > MAX_IMAGE_BYTES) {
    return { success: false, error: "Image must be smaller than 5MB" };
  }

  const product = await db.query.products.findFirst({ where: eq(products.id, productId) });
  if (!product) {
    return { success: false, error: "Product not found" };
  }

  const ext = file.name.split(".").pop()?.toLowerCase() || "jpg";
  const path = `${productId}/${nanoid()}.${ext}`;

  const { error: uploadError } = await supabaseAdmin.storage
    .from(PRODUCT_IMAGES_BUCKET)
    .upload(path, file, { contentType: file.type, upsert: false });

  if (uploadError) {
    console.error("Supabase upload failed:", uploadError);
    return { success: false, error: "Upload failed. Please try again." };
  }

  const {
    data: { publicUrl },
  } = supabaseAdmin.storage.from(PRODUCT_IMAGES_BUCKET).getPublicUrl(path);

  const [{ value: existingCount }] = await db
    .select({ value: count() })
    .from(productImages)
    .where(eq(productImages.productId, productId));

  await db.insert(productImages).values({
    productId,
    url: publicUrl,
    // The very first image uploaded for a product automatically becomes
    // primary, so a product never sits with images but no primary one.
    isPrimary: existingCount === 0,
    sortOrder: existingCount,
  });

  revalidatePath(`/admin/products/${productId}/edit`);
  revalidatePath("/admin/products");
  return { success: true };
}

export async function deleteProductImage(imageId: string, productId: string): Promise<ActionResult> {
  await requireAdmin();

  const image = await db.query.productImages.findFirst({ where: eq(productImages.id, imageId) });
  if (!image) {
    return { success: false, error: "Image not found" };
  }

  await db.delete(productImages).where(eq(productImages.id, imageId));

  const path = storagePathFromPublicUrl(image.url);
  if (path) {
    const { error } = await supabaseAdmin.storage.from(PRODUCT_IMAGES_BUCKET).remove([path]);
    // The DB row is already gone at this point — an orphaned storage
    // object is harmless and cheap to clean up later, so we log rather
    // than fail the request over it.
    if (error) console.error("Failed to remove storage object:", error);
  }

  // Deleting the primary image shouldn't silently leave the product with
  // zero primary images — promote the next one by sort order, if any.
  if (image.isPrimary) {
    const next = await db.query.productImages.findFirst({
      where: eq(productImages.productId, productId),
      orderBy: (img, { asc }) => [asc(img.sortOrder)],
    });
    if (next) {
      await db.update(productImages).set({ isPrimary: true }).where(eq(productImages.id, next.id));
    }
  }

  revalidatePath(`/admin/products/${productId}/edit`);
  revalidatePath("/admin/products");
  return { success: true };
}

export async function setPrimaryImage(imageId: string, productId: string): Promise<ActionResult> {
  await requireAdmin();

  // Unset every other primary first, then set this one — done as two
  // statements in one transaction so the partial unique index
  // (one primary per product) is never violated in between.
  await db.transaction(async (tx) => {
    await tx
      .update(productImages)
      .set({ isPrimary: false })
      .where(eq(productImages.productId, productId));
    await tx.update(productImages).set({ isPrimary: true }).where(eq(productImages.id, imageId));
  });

  revalidatePath(`/admin/products/${productId}/edit`);
  revalidatePath("/admin/products");
  return { success: true };
}

// ---------------------------------------------------------------------
// Variants
// ---------------------------------------------------------------------

export async function createVariant(productId: string, input: unknown): Promise<ActionResult> {
  await requireAdmin();

  const parsed = productVariantSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? "Invalid input" };
  }

  const product = await db.query.products.findFirst({
    where: eq(products.id, productId),
    with: { category: true, subcategory: true },
  });
  if (!product) {
    return { success: false, error: "Product not found" };
  }

  const duplicate = await db.query.productVariants.findFirst({
    where: and(
      eq(productVariants.productId, productId),
      eq(productVariants.color, parsed.data.color),
      eq(productVariants.size, parsed.data.size)
    ),
  });
  if (duplicate) {
    return { success: false, error: "A variant with this color and size already exists" };
  }

  const sku = generateSku({
    categoryCode: product.category.code,
    subcategoryCode: product.subcategory.code,
    productNumber: product.productNumber,
    color: parsed.data.color,
    size: parsed.data.size,
  });

  try {
    await db.insert(productVariants).values({
      productId,
      sku,
      size: parsed.data.size,
      color: parsed.data.color,
      colorHex: parsed.data.colorHex || null,
      stock: parsed.data.stock,
      price: String(parsed.data.price),
      salePrice: parsed.data.salePrice !== undefined ? String(parsed.data.salePrice) : null,
    });
  } catch (err) {
    const code = (err as { code?: string }).code;
    if (code === "23505") {
      return { success: false, error: "A variant with this SKU already exists" };
    }
    console.error("createVariant failed:", err);
    return { success: false, error: "Something went wrong. Please try again." };
  }

  revalidatePath(`/admin/products/${productId}/edit`);
  revalidatePath("/admin/products");
  return { success: true };
}

export async function updateVariant(
  id: string,
  productId: string,
  input: unknown
): Promise<ActionResult> {
  await requireAdmin();

  const parsed = productVariantSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? "Invalid input" };
  }

  const product = await db.query.products.findFirst({
    where: eq(products.id, productId),
    with: { category: true, subcategory: true },
  });
  if (!product) {
    return { success: false, error: "Product not found" };
  }

  const duplicate = await db.query.productVariants.findFirst({
    where: and(
      eq(productVariants.productId, productId),
      eq(productVariants.color, parsed.data.color),
      eq(productVariants.size, parsed.data.size)
    ),
  });
  if (duplicate && duplicate.id !== id) {
    return { success: false, error: "A variant with this color and size already exists" };
  }

  // Color/size are SKU inputs, so the SKU is always recomputed on update
  // rather than only when those fields visibly changed — cheap,
  // deterministic, and avoids a class of bugs where a stale SKU lingers.
  const sku = generateSku({
    categoryCode: product.category.code,
    subcategoryCode: product.subcategory.code,
    productNumber: product.productNumber,
    color: parsed.data.color,
    size: parsed.data.size,
  });

  try {
    await db
      .update(productVariants)
      .set({
        sku,
        size: parsed.data.size,
        color: parsed.data.color,
        colorHex: parsed.data.colorHex || null,
        stock: parsed.data.stock,
        price: String(parsed.data.price),
        salePrice: parsed.data.salePrice !== undefined ? String(parsed.data.salePrice) : null,
        updatedAt: new Date(),
      })
      .where(eq(productVariants.id, id));
  } catch (err) {
    const code = (err as { code?: string }).code;
    if (code === "23505") {
      return { success: false, error: "A variant with this SKU already exists" };
    }
    console.error("updateVariant failed:", err);
    return { success: false, error: "Something went wrong. Please try again." };
  }

  revalidatePath(`/admin/products/${productId}/edit`);
  revalidatePath("/admin/products");
  return { success: true };
}

export async function deleteVariant(id: string, productId: string): Promise<ActionResult> {
  await requireAdmin();

  try {
    await db.delete(productVariants).where(eq(productVariants.id, id));
  } catch (err) {
    console.error("deleteVariant failed:", err);
    return { success: false, error: "Something went wrong. Please try again." };
  }

  revalidatePath(`/admin/products/${productId}/edit`);
  revalidatePath("/admin/products");
  return { success: true };
}
