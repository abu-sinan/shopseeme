"use server";

import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { categories } from "@/db/schema/catalog";
import { categorySchema } from "@/lib/validations/category";
import { requireAdmin } from "@/lib/require-admin";

export type ActionResult = { success: true } | { success: false; error: string };

export async function createCategory(input: unknown): Promise<ActionResult> {
  await requireAdmin();

  const parsed = categorySchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? "Invalid input" };
  }

  const existing = await db.query.categories.findFirst({
    where: eq(categories.slug, parsed.data.slug),
  });
  if (existing) {
    return { success: false, error: "A category with this slug already exists" };
  }

  const codeTaken = await db.query.categories.findFirst({
    where: eq(categories.code, parsed.data.code),
  });
  if (codeTaken) {
    return { success: false, error: "A category with this code already exists" };
  }

  await db.insert(categories).values({
    name: parsed.data.name,
    slug: parsed.data.slug,
    code: parsed.data.code,
    sortOrder: parsed.data.sortOrder,
    description: parsed.data.description || null,
    image: parsed.data.image || null,
  });

  revalidatePath("/admin/categories");
  revalidatePath("/");
  return { success: true };
}

export async function updateCategory(id: string, input: unknown): Promise<ActionResult> {
  await requireAdmin();

  const parsed = categorySchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? "Invalid input" };
  }

  const existing = await db.query.categories.findFirst({
    where: eq(categories.slug, parsed.data.slug),
  });
  if (existing && existing.id !== id) {
    return { success: false, error: "A category with this slug already exists" };
  }

  const codeTaken = await db.query.categories.findFirst({
    where: eq(categories.code, parsed.data.code),
  });
  if (codeTaken && codeTaken.id !== id) {
    return { success: false, error: "A category with this code already exists" };
  }

  await db
    .update(categories)
    .set({
      name: parsed.data.name,
      slug: parsed.data.slug,
      code: parsed.data.code,
      sortOrder: parsed.data.sortOrder,
      description: parsed.data.description || null,
      image: parsed.data.image || null,
      updatedAt: new Date(),
    })
    .where(eq(categories.id, id));

  revalidatePath("/admin/categories");
  revalidatePath("/");
  return { success: true };
}

export async function deleteCategory(id: string): Promise<ActionResult> {
  await requireAdmin();

  try {
    await db.delete(categories).where(eq(categories.id, id));
  } catch (err) {
    const code = (err as { code?: string }).code;
    if (code === "23503") {
      return {
        success: false,
        error:
          "Can't delete — this category (or its subcategories) still has products. Remove or reassign them first.",
      };
    }
    console.error("deleteCategory failed:", err);
    return { success: false, error: "Something went wrong. Please try again." };
  }

  revalidatePath("/admin/categories");
  return { success: true };
}
