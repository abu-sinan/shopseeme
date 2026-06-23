import { describe, it, expect } from "vitest";
import { formatCurrency } from "./utils";

describe("formatCurrency", () => {
  it("formats with the BDT symbol and two decimal places", () => {
    expect(formatCurrency(1200)).toBe("৳1,200.00");
  });

  it("adds thousands separators", () => {
    expect(formatCurrency(1234567)).toBe("৳1,234,567.00");
  });

  it("rounds to two decimal places", () => {
    expect(formatCurrency(99.999)).toBe("৳100.00");
  });

  it("handles zero", () => {
    expect(formatCurrency(0)).toBe("৳0.00");
  });
});
