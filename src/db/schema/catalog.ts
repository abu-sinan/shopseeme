import {
  pgTable,
  uuid,
  text,
  varchar,
  integer,
  numeric,
  boolean,
  timestamp,
  uniqueIndex,
  index,
  check,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { productStatusEnum } from "./enums";

export const categories = pgTable(
  "categories",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: varchar("name", { length: 100 }).notNull(),
    slug: varchar("slug", { length: 100 }).notNull(),
    // SKU segment, e.g. "MEN". Explicit and admin-editable rather than
    // auto-derived from the name — naive truncation collides (see the
    // subcategory code comment below for the case that proves it).
    code: varchar("code", { length: 10 }).notNull(),
    // Controls display order in the navbar, footer, and homepage category
    // tiles — lower shows first. Admin-editable rather than alphabetical,
    // since "Men, Women, Kids, Accessories, Sale" is a deliberate business
    // order, not alphabetical.
    sortOrder: integer("sort_order").notNull().default(0),
    description: text("description"),
    image: text("image"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("categories_slug_idx").on(table.slug),
    uniqueIndex("categories_code_idx").on(table.code),
  ]
);

export const subcategories = pgTable(
  "subcategories",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    categoryId: uuid("category_id")
      .notNull()
      .references(() => categories.id, { onDelete: "cascade" }),
    name: varchar("name", { length: 100 }).notNull(),
    slug: varchar("slug", { length: 100 }).notNull(),
    // SKU segment, e.g. "TSH" for T-Shirt. Explicit rather than
    // auto-derived: the brief's own example data has Men > Panjabi and
    // Men > Pants, which both naively truncate to "PAN" — auto-deriving
    // this would silently produce colliding SKUs the first time someone
    // added both. Unique per category (mirrors slug's scope) below.
    code: varchar("code", { length: 10 }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    // Slug only has to be unique *within* a category — "Hoodie" exists
    // under both Men and Women, each with the same slug, in two rows.
    uniqueIndex("subcategories_category_slug_idx").on(table.categoryId, table.slug),
    uniqueIndex("subcategories_category_code_idx").on(table.categoryId, table.code),
    index("subcategories_category_id_idx").on(table.categoryId),
  ]
);

export const products = pgTable(
  "products",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: varchar("name", { length: 200 }).notNull(),
    slug: varchar("slug", { length: 220 }).notNull(),
    description: text("description"),
    categoryId: uuid("category_id")
      .notNull()
      .references(() => categories.id, { onDelete: "restrict" }),
    subcategoryId: uuid("subcategory_id")
      .notNull()
      .references(() => subcategories.id, { onDelete: "restrict" }),
    // Sequential per category+subcategory — feeds the "001" segment of the
    // SKU (e.g. SSM-MEN-TSH-001-BLK-M). Set by the product-creation server
    // action in the admin dashboard phase.
    productNumber: integer("product_number").notNull(),
    featured: boolean("featured").notNull().default(false),
    newArrival: boolean("new_arrival").notNull().default(false),
    status: productStatusEnum("status").notNull().default("draft"),
    metaTitle: varchar("meta_title", { length: 200 }),
    metaDescription: varchar("meta_description", { length: 300 }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("products_slug_idx").on(table.slug),
    uniqueIndex("products_category_subcategory_number_idx").on(
      table.categoryId,
      table.subcategoryId,
      table.productNumber
    ),
    // Covers the PLP's core query: published products in a given
    // category + subcategory.
    index("products_category_subcategory_status_idx").on(
      table.categoryId,
      table.subcategoryId,
      table.status
    ),
    index("products_featured_idx").on(table.featured),
    index("products_new_arrival_idx").on(table.newArrival),
    index("products_name_idx").on(table.name),
  ]
);

export const productVariants = pgTable(
  "product_variants",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    productId: uuid("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    sku: varchar("sku", { length: 50 }).notNull(),
    size: varchar("size", { length: 20 }),
    color: varchar("color", { length: 50 }),
    // Optional hex value (e.g. "#1a1a1a") for rendering a color swatch in
    // PLP filters / the variant picker — not required by the brief, cheap
    // to add now, expensive to retrofit once products exist.
    colorHex: varchar("color_hex", { length: 7 }),
    stock: integer("stock").notNull().default(0),
    price: numeric("price", { precision: 10, scale: 2 }).notNull(),
    salePrice: numeric("sale_price", { precision: 10, scale: 2 }),
    image: text("image"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("product_variants_sku_idx").on(table.sku),
    uniqueIndex("product_variants_product_size_color_idx").on(
      table.productId,
      table.size,
      table.color
    ),
    index("product_variants_product_id_idx").on(table.productId),
    check("product_variants_stock_non_negative", sql`${table.stock} >= 0`),
    check(
      "product_variants_sale_price_lt_price",
      sql`${table.salePrice} IS NULL OR ${table.salePrice} < ${table.price}`
    ),
  ]
);

export const productImages = pgTable(
  "product_images",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    productId: uuid("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    url: text("url").notNull(),
    altText: varchar("alt_text", { length: 200 }),
    isPrimary: boolean("is_primary").notNull().default(false),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("product_images_product_id_idx").on(table.productId),
    // Partial unique index: at most one row per product can have
    // is_primary = true. Enforced by Postgres, not just app logic.
    uniqueIndex("product_images_one_primary_per_product_idx")
      .on(table.productId)
      .where(sql`${table.isPrimary} = true`),
  ]
);
