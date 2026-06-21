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

// Only "cod" for the MVP — SSLCommerz gets added here later without
// touching anything else, since every order row already carries this enum.
export const paymentMethodEnum = pgEnum("payment_method", ["cod"]);
