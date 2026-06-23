import { describe, it, expect } from "vitest";
import { productVariantSchema } from "./product";

const validBase = {
  size: "Medium",
  color: "Black",
  colorHex: "",
  stock: 10,
  price: 1200,
};

describe("productVariantSchema", () => {
  it("accepts a valid variant with no sale price", () => {
    expect(productVariantSchema.safeParse(validBase).success).toBe(true);
  });

  it("accepts a sale price lower than the regular price", () => {
    const result = productVariantSchema.safeParse({ ...validBase, salePrice: 999 });
    expect(result.success).toBe(true);
  });

  it("rejects a sale price equal to or higher than the regular price", () => {
    const result = productVariantSchema.safeParse({ ...validBase, salePrice: 1200 });
    expect(result.success).toBe(false);
  });

  it("rejects negative stock", () => {
    const result = productVariantSchema.safeParse({ ...validBase, stock: -1 });
    expect(result.success).toBe(false);
  });

  /**
   * Regression guard: productVariantSchema previously used
   * z.coerce.number() for stock/price/salePrice, which broke the Vercel
   * production build (zodResolver's Resolver type couldn't reconcile the
   * schema's divergent input/output types — see SETUP.md's "Post-batch
   * fix #2"). The fix was switching to plain z.number(), which means
   * this schema should NOT coerce string input into numbers — if it
   * does, that's a sign z.coerce crept back in.
   */
  it("does NOT coerce a numeric string into a number (regression guard)", () => {
    const result = productVariantSchema.safeParse({
      ...validBase,
      price: "1200" as unknown as number,
    });
    expect(result.success).toBe(false);
  });
});
