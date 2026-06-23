import { describe, it, expect } from "vitest";
import { getDisplayPrice } from "./product-display";

describe("getDisplayPrice", () => {
  it("returns null for a product with no variants", () => {
    expect(getDisplayPrice([])).toBeNull();
  });

  it("reports a single price with no sale when all variants match", () => {
    const result = getDisplayPrice([
      { price: "1200.00", salePrice: null },
      { price: "1200.00", salePrice: null },
    ]);
    expect(result).toMatchObject({ min: 1200, max: 1200, isRange: false, hasSale: false });
  });

  it("reports a price range when variants differ", () => {
    const result = getDisplayPrice([
      { price: "1200.00", salePrice: null },
      { price: "1500.00", salePrice: null },
    ]);
    expect(result).toMatchObject({ min: 1200, max: 1500, isRange: true });
  });

  it("uses the sale price as the effective price when present", () => {
    const result = getDisplayPrice([{ price: "1000.00", salePrice: "800.00" }]);
    expect(result).toMatchObject({ min: 800, max: 800, hasSale: true, originalMin: 1000 });
  });

  it("flags hasSale if ANY variant has a sale price, even if others don't", () => {
    const result = getDisplayPrice([
      { price: "1000.00", salePrice: "800.00" },
      { price: "1000.00", salePrice: null },
    ]);
    expect(result?.hasSale).toBe(true);
  });
});
