import { describe, it, expect } from "vitest";
import { categorySchema } from "./category";

const validBase = {
  name: "Men",
  slug: "men",
  code: "MEN",
  sortOrder: 1,
  description: "",
  image: "",
};

describe("categorySchema", () => {
  it("accepts a normal valid category", () => {
    expect(categorySchema.safeParse(validBase).success).toBe(true);
  });

  it.each(["admin", "login", "register", "account", "api", "product", "search", "cart", "checkout"])(
    "rejects the reserved slug %s",
    (slug) => {
      const result = categorySchema.safeParse({ ...validBase, slug });
      expect(result.success).toBe(false);
    }
  );

  it("rejects a lowercase SKU code", () => {
    const result = categorySchema.safeParse({ ...validBase, code: "men" });
    expect(result.success).toBe(false);
  });

  it("rejects an uppercase slug", () => {
    const result = categorySchema.safeParse({ ...validBase, slug: "Men" });
    expect(result.success).toBe(false);
  });
});
