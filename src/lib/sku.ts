const COLOR_CODES: Record<string, string> = {
  black: "BLK",
  white: "WHT",
  red: "RED",
  blue: "BLU",
  navy: "NVY",
  green: "GRN",
  yellow: "YLW",
  orange: "ORG",
  purple: "PPL",
  pink: "PNK",
  gray: "GRY",
  grey: "GRY",
  brown: "BRN",
  beige: "BEG",
  maroon: "MRN",
  olive: "OLV",
  teal: "TEL",
  khaki: "KHK",
  cream: "CRM",
  gold: "GLD",
  silver: "SLV",
  multi: "MLT",
};

/**
 * Falls back to the first 3 letters of the color name (padded) for
 * anything not in the map above, so a typo'd or unusual color name never
 * breaks SKU generation — it just produces a less-pretty code.
 */
export function colorCode(color: string): string {
  const key = color.trim().toLowerCase();
  if (COLOR_CODES[key]) return COLOR_CODES[key];
  const letters = color.replace(/[^a-zA-Z]/g, "").toUpperCase();
  return (letters || "COL").slice(0, 3).padEnd(3, "X");
}

const SIZE_CODES: Record<string, string> = {
  "extra small": "XS",
  xs: "XS",
  small: "S",
  s: "S",
  medium: "M",
  m: "M",
  large: "L",
  l: "L",
  "extra large": "XL",
  xl: "XL",
  xxl: "XXL",
  "2xl": "XXL",
  xxxl: "XXXL",
  "3xl": "XXXL",
};

/** Numeric sizes (e.g. "32", "28") pass through unchanged after this. */
export function sizeCode(size: string): string {
  const key = size.trim().toLowerCase();
  if (SIZE_CODES[key]) return SIZE_CODES[key];
  return size.trim().toUpperCase().replace(/\s+/g, "");
}

export function formatProductNumber(n: number): string {
  return String(n).padStart(3, "0");
}

/**
 * SSM-{CATEGORY}-{SUBCATEGORY}-{productNumber}-{COLOR}-{SIZE}
 * e.g. SSM-MEN-TSH-001-BLK-M
 *
 * categoryCode/subcategoryCode come from the admin-set `code` column on
 * categories/subcategories — NOT auto-derived from the name. Naive
 * truncation collides: "Panjabi" and "Pants" both reduce to "PAN", which
 * is exactly the pair the brief's own example data contains under Men.
 */
export function generateSku(params: {
  categoryCode: string;
  subcategoryCode: string;
  productNumber: number;
  color: string;
  size: string;
}): string {
  const { categoryCode, subcategoryCode, productNumber, color, size } = params;
  return [
    "SSM",
    categoryCode.toUpperCase(),
    subcategoryCode.toUpperCase(),
    formatProductNumber(productNumber),
    colorCode(color),
    sizeCode(size),
  ].join("-");
}
