import { describe, it, expect } from "vitest";
import { generateOrderNumber } from "./order-number";

describe("generateOrderNumber", () => {
  it("matches the brief's format: SSM-XXXXXXXX-XXXX", () => {
    expect(generateOrderNumber()).toMatch(/^SSM-[A-Z0-9]{8}-[A-Z0-9]{4}$/);
  });

  it("never includes visually ambiguous characters (0, O, 1, I)", () => {
    for (let i = 0; i < 100; i++) {
      const orderNumber = generateOrderNumber();
      expect(orderNumber).not.toMatch(/[01OI]/);
    }
  });

  it("doesn't produce collisions across many calls", () => {
    const numbers = new Set(Array.from({ length: 1000 }, () => generateOrderNumber()));
    expect(numbers.size).toBe(1000);
  });
});
