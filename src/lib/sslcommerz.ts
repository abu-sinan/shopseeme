import SSLCommerzPayment from "sslcommerz-lts";

/**
 * Lazy initializer — credentials are only required when a payment is
 * actually attempted, not at module load / build time. This way the
 * SSLCommerz option can appear on checkout even before credentials are
 * configured, and the build never fails just because the env vars are
 * missing.
 */
function createSSLCZ(): SSLCommerzPayment {
  const storeId = process.env.SSLCOMMERZ_STORE_ID;
  const storePassword = process.env.SSLCOMMERZ_STORE_PASSWORD;

  if (!storeId || !storePassword) {
    throw new Error(
      "SSLCOMMERZ_STORE_ID and SSLCOMMERZ_STORE_PASSWORD must be set. " +
        "Add them to your .env file (local) and Vercel Environment Variables (production)."
    );
  }

  const isLive = process.env.SSLCOMMERZ_IS_LIVE === "true";
  return new SSLCommerzPayment(storeId, storePassword, isLive);
}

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

export async function initiateSSLCommerzPayment(
  input: InitiatePaymentInput
): Promise<InitiatePaymentResult> {
  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

  try {
    const sslcz = createSSLCZ();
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

export async function validateSSLCommerzTransaction(valId: string): Promise<ValidationResult> {
  try {
    const sslcz = createSSLCZ();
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
