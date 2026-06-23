import {
  pgTable,
  uuid,
  text,
  varchar,
  integer,
  numeric,
  timestamp,
  uniqueIndex,
  index,
  check,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { orderStatusEnum, paymentMethodEnum, paymentStatusEnum } from "./enums";
import { user } from "./auth";
import { productVariants } from "./catalog";

export const orders = pgTable(
  "orders",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    // Customer-facing code, e.g. SSM-MQDT77Z7-8DTQ — generated in the
    // checkout server action, never the raw `id` above.
    orderNumber: varchar("order_number", { length: 30 }).notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "restrict" }),
    subtotal: numeric("subtotal", { precision: 10, scale: 2 }).notNull(),
    deliveryCharge: numeric("delivery_charge", { precision: 10, scale: 2 })
      .notNull()
      .default("0"),
    total: numeric("total", { precision: 10, scale: 2 }).notNull(),
    paymentMethod: paymentMethodEnum("payment_method").notNull().default("cod"),
    // Only meaningful for sslcommerz orders — cod doesn't track digital
    // payment status (cash isn't collected until delivery). Defaults to
    // "pending" for both, but cod orders simply never transition it.
    paymentStatus: paymentStatusEnum("payment_status").notNull().default("pending"),
    // SSLCommerz's val_id, populated once IPN validation confirms a
    // successful payment — the authoritative record that this specific
    // transaction was checked against SSLCommerz's own validation API,
    // not just trusted from a browser redirect.
    sslValId: varchar("ssl_val_id", { length: 100 }),
    status: orderStatusEnum("status").notNull().default("pending"),
    customerName: varchar("customer_name", { length: 150 }).notNull(),
    customerPhone: varchar("customer_phone", { length: 20 }).notNull(),
    address: text("address").notNull(),
    city: varchar("city", { length: 100 }).notNull(),
    note: text("note"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("orders_order_number_idx").on(table.orderNumber),
    index("orders_user_id_idx").on(table.userId),
    index("orders_status_idx").on(table.status),
    index("orders_created_at_idx").on(table.createdAt),
  ]
);

export const orderItems = pgTable(
  "order_items",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orderId: uuid("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    // Nullable + set null on delete: line items are a point-in-time
    // snapshot (see fields below), so they must survive a variant being
    // edited or removed later.
    productVariantId: uuid("product_variant_id").references(() => productVariants.id, {
      onDelete: "set null",
    }),
    productName: varchar("product_name", { length: 200 }).notNull(),
    sku: varchar("sku", { length: 50 }).notNull(),
    size: varchar("size", { length: 20 }),
    color: varchar("color", { length: 50 }),
    quantity: integer("quantity").notNull(),
    price: numeric("price", { precision: 10, scale: 2 }).notNull(),
    subtotal: numeric("subtotal", { precision: 10, scale: 2 }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("order_items_order_id_idx").on(table.orderId),
    index("order_items_product_variant_id_idx").on(table.productVariantId),
    check("order_items_quantity_positive", sql`${table.quantity} > 0`),
  ]
);
