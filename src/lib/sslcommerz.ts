import SSLCommerzPayment from "sslcommerz-lts";

if (!process.env.SSLCOMMERZ_STORE_ID) {
  throw new Error("SSLCOMMERZ_STORE_ID is not set.");
}
if (!process.env.SSLCOMMERZ_STORE_PASSWORD) {
  throw new Error("SSLCOMMERZ_STORE_PASSWORD is not set.");
}

const STORE_ID = process.env.SSLCOMMERZ_STORE_ID;
const STORE_PASSWORD = process.env.SSLCOMMERZ_STORE_PASSWORD;
const IS_LIVE = process.env.SSLCOMMERZ_IS_LIVE === "true";

const sslcz = new SSLCommerzPayment(STORE_ID, STORE_PASSWORD, IS_LIVE);

type InitiatePaymentInput = {
  orderNumber: string;
  totalAmount: number;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  address: string;
  city: string;
};

export type InitiatePaymentResult =
  | { success: true; gatewayUrl: string }
  | { success: false; error: string };

/**
 * Starts a payment session and returns the URL to redirect the customer
 * to. orderNumber doubles as SSLCommerz's tran_id — it's already
 * unique (DB unique index), so there's no need to mint a separate id.
 */
export async function initiateSSLCommerzPayment(
  input: InitiatePaymentInput
): Promise<InitiatePaymentResult> {
  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

  try {
    const response = await sslcz.init({
      total_amount: input.totalAmount,
      currency: "BDT",
      tran_id: input.orderNumber,
      success_url: `${appUrl}/api/payment/sslcommerz/success`,
      fail_url: `${appUrl}/api/payment/sslcommerz/fail`,
      cancel_url: `${appUrl}/api/payment/sslcommerz/cancel`,
      ipn_url: `${appUrl}/api/payment/sslcommerz/ipn`,
      shipping_method: "Courier",
      product_name: "ShopSeeMe order",
      product_category: "Clothing",
      product_profile: "general",
      cus_name: input.customerName,
      cus_email: input.customerEmail,
      cus_add1: input.address,
      cus_city: input.city,
      cus_postcode: "1000",
      cus_country: "Bangladesh",
      cus_phone: input.customerPhone,
      ship_name: input.customerName,
      ship_add1: input.address,
      ship_city: input.city,
      ship_postcode: "1000",
      ship_country: "Bangladesh",
      value_a: input.orderNumber,
    });

    if (response.status !== "SUCCESS" || !response.GatewayPageURL) {
      console.error("SSLCommerz init failed:", response.failedreason ?? response);
      return { success: false, error: "Couldn't start the payment session. Please try again." };
    }

    return { success: true, gatewayUrl: response.GatewayPageURL };
  } catch (err) {
    console.error("SSLCommerz init threw:", err);
    return { success: false, error: "Couldn't start the payment session. Please try again." };
  }
}

export type ValidationResult =
  | { valid: true; transactionId: string; amount: number; valId: string }
  | { valid: false };

/**
 * Calls SSLCommerz's own Transaction Validation API — the authoritative
 * check, never trusted from a browser redirect or an unverified POST
 * body alone. Both the IPN handler and (defensively) anywhere else that
 * needs to confirm a payment actually went through should go through
 * this, not just check a status field on the client-visible callback.
 */
export async function validateSSLCommerzTransaction(valId: string): Promise<ValidationResult> {
  try {
    const response = await sslcz.validate({ val_id: valId });

    if (response.status !== "VALID" && response.status !== "VALIDATED") {
      return { valid: false };
    }

    return {
      valid: true,
      transactionId: response.tran_id,
      amount: Number(response.amount),
      valId: response.val_id,
    };
  } catch (err) {
    console.error("SSLCommerz validate threw:", err);
    return { valid: false };
  }
}
