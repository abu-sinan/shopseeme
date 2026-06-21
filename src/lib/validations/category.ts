import { z } from "zod";

// Categories are publicly routed at /[slug] via a dynamic segment. Static
// routes always win over a dynamic one at the same level in Next.js, so a
// category slug matching one of these would silently become unreachable
// at its clean URL (the static route would render instead) — caught here
// rather than as a confusing bug reported after launch.
const RESERVED_SLUGS = [
  "admin",
  "login",
  "register",
  "account",
  "api",
  "product",
  "products",
  "search",
  "cart",
  "checkout",
];

export const categorySchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters").max(100),
  slug: z
    .string()
    .min(2, "Slug must be at least 2 characters")
    .max(100)
    .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Use lowercase letters, numbers, and hyphens only")
    .refine((val) => !RESERVED_SLUGS.includes(val), {
      message: "This slug is reserved for a site route — please choose another",
    }),
  code: z
    .string()
    .min(2, "Code must be 2-10 letters")
    .max(10, "Code must be 2-10 letters")
    .regex(/^[A-Z0-9]+$/, "Use uppercase letters and numbers only")
    .describe("Short uppercase code used in SKUs, e.g. MEN"),
  // Plain z.number(), not z.coerce.number() — see the comment on
  // productVariantSchema in src/lib/validations/product.ts for why:
  // coerce gives the schema a different input/output type, which breaks
  // zodResolver's generic signature against useForm<CategoryInput>. The
  // string→number conversion happens at the register() call instead.
  sortOrder: z.number().int("Must be a whole number"),
  description: z.string().max(500).optional().or(z.literal("")),
  image: z.string().max(2000).optional().or(z.literal("")),
});

export type CategoryInput = z.infer<typeof categorySchema>;
