import { describe, it, expect } from "vitest";
import { generateSku, colorCode, sizeCode, formatProductNumber } from "./sku";

describe("generateSku", () => {
  it("matches the brief's example format exactly", () => {
    const sku = generateSku({
      categoryCode: "MEN",
      subcategoryCode: "TSH",
      productNumber: 1,
      color: "Black",
      size: "Medium",
    });
    expect(sku).toBe("SSM-MEN-TSH-001-BLK-M");
  });

  it("resolves the Panjabi/Pants collision with distinct subcategory codes", () => {
    // This is the exact scenario the explicit `code` column on
    // subcategories exists to prevent — both names naively truncate to
    // "PAN", but the admin-set codes (PAN vs PNT) keep the SKUs distinct.
    const panjabiSku = generateSku({
      categoryCode: "MEN",
      subcategoryCode: "PAN",
      productNumber: 1,
      color: "White",
      size: "Large",
    });
    const pantsSku = generateSku({
      categoryCode: "MEN",
      subcategoryCode: "PNT",
      productNumber: 1,
      color: "White",
      size: "Large",
    });
    expect(panjabiSku).not.toBe(pantsSku);
  });

  it("pads product numbers to 3 digits", () => {
    expect(formatProductNumber(1)).toBe("001");
    expect(formatProductNumber(42)).toBe("042");
    expect(formatProductNumber(999)).toBe("999");
  });
});

describe("colorCode", () => {
  it("maps known colors to their 3-letter codes", () => {
    expect(colorCode("Black")).toBe("BLK");
    expect(colorCode("white")).toBe("WHT");
    expect(colorCode("NAVY")).toBe("NVY");
  });

  it("falls back to a derived code for unknown colors instead of failing", () => {
    const code = colorCode("Chartreuse");
    expect(code).toHaveLength(3);
    expect(code).toBe("CHA");
  });
});

describe("sizeCode", () => {
  it("maps known sizes to standard abbreviations", () => {
    expect(sizeCode("Small")).toBe("S");
    expect(sizeCode("medium")).toBe("M");
    expect(sizeCode("Extra Large")).toBe("XL");
  });

  it("passes numeric sizes through unchanged", () => {
    expect(sizeCode("32")).toBe("32");
  });
});
