import { z } from "zod";

export const checkoutSchema = z.object({
  fullName: z.string().min(2, "Name must be at least 2 characters").max(150),
  phone: z
    .string()
    .min(7, "Enter a valid phone number")
    .max(20)
    .regex(/^[0-9+\-\s()]+$/, "Use numbers and +, -, spaces only"),
  address: z.string().min(5, "Address must be at least 5 characters").max(500),
  city: z.string().min(2, "City is required").max(100),
  note: z.string().max(500).optional().or(z.literal("")),
});

export type CheckoutInput = z.infer<typeof checkoutSchema>;

const cartLineSchema = z.object({
  variantId: z.string().min(1),
  quantity: z.number().int().min(1).max(99),
});

// What's actually sent to placeOrder: checkout details + cart line
// references only (variantId + quantity). Price and product details are
// deliberately NOT part of this payload — they're always recomputed
// server-side from the database, never trusted from the client.
export const placeOrderSchema = checkoutSchema.extend({
  items: z.array(cartLineSchema).min(1, "Your cart is empty"),
});

export type PlaceOrderInput = z.infer<typeof placeOrderSchema>;
