"use server";

import { revalidatePath } from "next/cache";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { subcategories } from "@/db/schema/catalog";
import { subcategorySchema } from "@/lib/validations/subcategory";
import { requireAdmin } from "@/lib/require-admin";

export type ActionResult = { success: true } | { success: false; error: string };

export async function createSubcategory(input: unknown): Promise<ActionResult> {
  await requireAdmin();

  const parsed = subcategorySchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? "Invalid input" };
  }

  const existing = await db.query.subcategories.findFirst({
    where: and(
      eq(subcategories.categoryId, parsed.data.categoryId),
      eq(subcategories.slug, parsed.data.slug)
    ),
  });
  if (existing) {
    return { success: false, error: "This category already has a subcategory with that slug" };
  }

  const codeTaken = await db.query.subcategories.findFirst({
    where: and(
      eq(subcategories.categoryId, parsed.data.categoryId),
      eq(subcategories.code, parsed.data.code)
    ),
  });
  if (codeTaken) {
    return { success: false, error: "This category already has a subcategory with that code" };
  }

  await db.insert(subcategories).values(parsed.data);
  revalidatePath("/admin/subcategories");
  return { success: true };
}

export async function updateSubcategory(id: string, input: unknown): Promise<ActionResult> {
  await requireAdmin();

  const parsed = subcategorySchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? "Invalid input" };
  }

  const existing = await db.query.subcategories.findFirst({
    where: and(
      eq(subcategories.categoryId, parsed.data.categoryId),
      eq(subcategories.slug, parsed.data.slug)
    ),
  });
  if (existing && existing.id !== id) {
    return { success: false, error: "This category already has a subcategory with that slug" };
  }

  const codeTaken = await db.query.subcategories.findFirst({
    where: and(
      eq(subcategories.categoryId, parsed.data.categoryId),
      eq(subcategories.code, parsed.data.code)
    ),
  });
  if (codeTaken && codeTaken.id !== id) {
    return { success: false, error: "This category already has a subcategory with that code" };
  }

  await db
    .update(subcategories)
    .set({ ...parsed.data, updatedAt: new Date() })
    .where(eq(subcategories.id, id));

  revalidatePath("/admin/subcategories");
  return { success: true };
}

export async function deleteSubcategory(id: string): Promise<ActionResult> {
  await requireAdmin();

  try {
    await db.delete(subcategories).where(eq(subcategories.id, id));
  } catch (err) {
    const code = (err as { code?: string }).code;
    if (code === "23503") {
      return {
        success: false,
        error: "Can't delete — this subcategory still has products. Remove or reassign them first.",
      };
    }
    console.error("deleteSubcategory failed:", err);
    return { success: false, error: "Something went wrong. Please try again." };
  }

  revalidatePath("/admin/subcategories");
  return { success: true };
}
