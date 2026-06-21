/**
 * Flat delivery charge applied to every order, in the same currency unit
 * as variant prices (BDT — see the assumption noted in src/lib/utils.ts).
 * This is a business policy decision, not a technical one: set it to
 * match whatever your actual courier/delivery partner charges. A single
 * flat rate is the simplest correct MVP starting point — zone-based
 * pricing (inside vs. outside Dhaka, for example) would extend the
 * order-total calculation in src/lib/actions/orders.ts, not this file.
 */
export const DELIVERY_CHARGE = 60;
