import { pgEnum } from "drizzle-orm/pg-core";

export const userRoleEnum = pgEnum("user_role", ["admin", "customer"]);

export const productStatusEnum = pgEnum("product_status", [
  "draft",
  "published",
  "archived",
]);

export const orderStatusEnum = pgEnum("order_status", [
  "pending",
  "confirmed",
  "shipped",
  "delivered",
  "cancelled",
]);

// "cod" was the MVP default; "sslcommerz" added per the brief's own
// stated next step — every order row already carried this enum, so
// adding the value didn't require restructuring anything.
export const paymentMethodEnum = pgEnum("payment_method", ["cod", "sslcommerz"]);

// Payment status (did they actually pay) is a distinct concern from
// order status (what stage of fulfillment it's at) — COD orders don't
// really use this (cash isn't tracked digitally until delivery), but
// SSLCommerz orders need it to distinguish "order exists, payment still
// pending/failed" from "paid and ready to fulfill".
export const paymentStatusEnum = pgEnum("payment_status", ["pending", "paid", "failed"]);
