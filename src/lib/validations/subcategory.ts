import { z } from "zod";

export const subcategorySchema = z.object({
  categoryId: z.string().min(1, "Category is required"),
  name: z.string().min(2, "Name must be at least 2 characters").max(100),
  slug: z
    .string()
    .min(2, "Slug must be at least 2 characters")
    .max(100)
    .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Use lowercase letters, numbers, and hyphens only"),
  code: z
    .string()
    .min(2, "Code must be 2-10 letters")
    .max(10, "Code must be 2-10 letters")
    .regex(/^[A-Z0-9]+$/, "Use uppercase letters and numbers only")
    .describe("Short uppercase code used in SKUs, e.g. TSH"),
});

export type SubcategoryInput = z.infer<typeof subcategorySchema>;
