import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * BDT is the working assumption for currency (SSLCommerz + a "Panjabi"
 * subcategory both point at the Bangladeshi market). It's isolated to this
 * one function — say so if that's wrong and every call site updates at
 * once.
 */
export function formatCurrency(amount: number): string {
  return `৳${amount.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}
