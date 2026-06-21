import { z } from "zod";

export const productSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters").max(200),
  slug: z
    .string()
    .min(2, "Slug must be at least 2 characters")
    .max(220)
    .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Use lowercase letters, numbers, and hyphens only"),
  description: z.string().max(5000).optional().or(z.literal("")),
  categoryId: z.string().min(1, "Category is required"),
  subcategoryId: z.string().min(1, "Subcategory is required"),
  featured: z.boolean(),
  newArrival: z.boolean(),
  status: z.enum(["draft", "published", "archived"]),
  metaTitle: z.string().max(200).optional().or(z.literal("")),
  metaDescription: z.string().max(300).optional().or(z.literal("")),
});

export type ProductInput = z.infer<typeof productSchema>;

export const productVariantSchema = z
  .object({
    size: z.string().min(1, "Size is required").max(20),
    color: z.string().min(1, "Color is required").max(50),
    colorHex: z
      .string()
      .regex(/^#[0-9A-Fa-f]{6}$/, "Use a hex color like #1a1a1a")
      .optional()
      .or(z.literal("")),
    // Plain z.number(), not z.coerce.number() — coerce gives the schema a
    // different "input" type (unknown) than "output" type (number), and
    // zodResolver's Resolver<input, context, output> generic can't
    // reconcile that against useForm<ProductVariantInput>'s single type
    // parameter (which only sees the output type). That mismatch is
    // exactly what broke the production build. With plain z.number(),
    // input and output are identical, so the mismatch can't occur — the
    // string→number conversion now happens at the register() call in
    // variant-form-dialog.tsx instead (valueAsNumber / setValueAs).
    stock: z.number().int("Must be a whole number").min(0, "Stock can't be negative"),
    price: z.number().positive("Price must be greater than 0"),
    salePrice: z.number().positive("Sale price must be greater than 0").optional(),
  })
  .refine((data) => data.salePrice === undefined || data.salePrice < data.price, {
    message: "Sale price must be less than the regular price",
    path: ["salePrice"],
  });

export type ProductVariantInput = z.infer<typeof productVariantSchema>;
