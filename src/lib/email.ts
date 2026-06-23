import { Resend } from "resend";

if (!process.env.RESEND_API_KEY) {
  throw new Error("RESEND_API_KEY is not set.");
}
if (!process.env.RESEND_FROM_EMAIL) {
  throw new Error("RESEND_FROM_EMAIL is not set.");
}

const resend = new Resend(process.env.RESEND_API_KEY);
const FROM = process.env.RESEND_FROM_EMAIL;

/**
 * General-purpose sender — kept separate from the OTP-specific function
 * below so future email types (order confirmations, status-change
 * notifications — both known gaps, not built yet) can reuse this same
 * primitive instead of each wiring up their own Resend call.
 */
async function sendEmail({
  to,
  subject,
  html,
}: {
  to: string;
  subject: string;
  html: string;
}): Promise<void> {
  const { error } = await resend.emails.send({ from: FROM, to, subject, html });
  if (error) {
    console.error("Resend send failed:", error);
    throw new Error("Failed to send email");
  }
}

const OTP_PURPOSE_COPY: Record<string, { subject: string; heading: string; body: string }> = {
  "email-verification": {
    subject: "Verify your email — ShopSeeMe",
    heading: "Verify your email",
    body: "Enter this code to verify your email address and finish creating your account.",
  },
  "sign-in": {
    subject: "Your sign-in code — ShopSeeMe",
    heading: "Sign in to ShopSeeMe",
    body: "Enter this code to sign in.",
  },
  "forget-password": {
    subject: "Reset your password — ShopSeeMe",
    heading: "Reset your password",
    body: "Enter this code to reset your password.",
  },
};

/**
 * Wired directly into Better Auth's emailOTP plugin (src/lib/auth.ts) via
 * its sendVerificationOTP callback. type matches whichever OTP flow
 * triggered it — this app currently only uses "email-verification", but
 * the other two are handled too since the plugin covers all three.
 */
export async function sendVerificationCodeEmail({
  email,
  otp,
  type,
}: {
  email: string;
  otp: string;
  type: string;
}): Promise<void> {
  const copy = OTP_PURPOSE_COPY[type] ?? OTP_PURPOSE_COPY["email-verification"];

  const html = `
    <div style="font-family: -apple-system, sans-serif; max-width: 480px; margin: 0 auto; padding: 32px 24px;">
      <h1 style="font-size: 20px; font-weight: 600; color: #171717; margin: 0 0 12px;">${copy.heading}</h1>
      <p style="font-size: 14px; color: #525252; line-height: 1.5; margin: 0 0 24px;">${copy.body}</p>
      <div style="background: #f5f5f5; border-radius: 8px; padding: 20px; text-align: center; margin-bottom: 24px;">
        <span style="font-size: 32px; font-weight: 700; letter-spacing: 6px; color: #171717;">${otp}</span>
      </div>
      <p style="font-size: 13px; color: #a3a3a3; margin: 0;">
        This code expires shortly. If you didn't request this, you can safely ignore this email.
      </p>
    </div>
  `;

  await sendEmail({ to: email, subject: copy.subject, html });
}

type OrderEmailItem = {
  productName: string;
  color: string | null;
  size: string | null;
  quantity: number;
  subtotal: string;
};

function formatBDT(amount: string | number): string {
  return `৳${Number(amount).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function itemsListHtml(items: OrderEmailItem[]): string {
  return items
    .map(
      (item) => `
        <tr>
          <td style="padding: 8px 0; font-size: 14px; color: #404040;">
            ${item.productName} (${item.color ?? ""}/${item.size ?? ""}) × ${item.quantity}
          </td>
          <td style="padding: 8px 0; font-size: 14px; color: #171717; text-align: right; white-space: nowrap;">
            ${formatBDT(item.subtotal)}
          </td>
        </tr>`
    )
    .join("");
}

/** Sent from placeOrder (src/lib/actions/orders.ts) right after an order is created. */
export async function sendOrderConfirmationEmail({
  email,
  orderNumber,
  items,
  subtotal,
  deliveryCharge,
  total,
  address,
  city,
}: {
  email: string;
  orderNumber: string;
  items: OrderEmailItem[];
  subtotal: string;
  deliveryCharge: string;
  total: string;
  address: string;
  city: string;
}): Promise<void> {
  const html = `
    <div style="font-family: -apple-system, sans-serif; max-width: 480px; margin: 0 auto; padding: 32px 24px;">
      <h1 style="font-size: 20px; font-weight: 600; color: #171717; margin: 0 0 4px;">Order confirmed</h1>
      <p style="font-size: 13px; color: #a3a3a3; font-family: monospace; margin: 0 0 24px;">${orderNumber}</p>
      <table style="width: 100%; border-collapse: collapse;">
        ${itemsListHtml(items)}
      </table>
      <table style="width: 100%; border-collapse: collapse; margin-top: 16px; border-top: 1px solid #e5e5e5; padding-top: 12px;">
        <tr><td style="padding: 4px 0; font-size: 13px; color: #737373;">Subtotal</td><td style="padding: 4px 0; font-size: 13px; color: #171717; text-align: right;">${formatBDT(subtotal)}</td></tr>
        <tr><td style="padding: 4px 0; font-size: 13px; color: #737373;">Delivery</td><td style="padding: 4px 0; font-size: 13px; color: #171717; text-align: right;">${formatBDT(deliveryCharge)}</td></tr>
        <tr><td style="padding: 8px 0 0; font-size: 14px; font-weight: 600; color: #171717; border-top: 1px solid #e5e5e5;">Total</td><td style="padding: 8px 0 0; font-size: 14px; font-weight: 600; color: #171717; text-align: right; border-top: 1px solid #e5e5e5;">${formatBDT(total)}</td></tr>
      </table>
      <p style="font-size: 13px; color: #737373; margin: 24px 0 0;">
        Delivering to ${address}, ${city}. Cash on delivery — pay when it arrives.
      </p>
    </div>
  `;

  await sendEmail({ to: email, subject: `Order confirmed — ${orderNumber}`, html });
}

const STATUS_COPY: Record<string, string> = {
  confirmed: "Your order has been confirmed and is being prepared.",
  shipped: "Your order is on its way.",
  delivered: "Your order has been delivered. Thanks for shopping with us!",
  cancelled: "Your order has been cancelled.",
};

/** Sent from updateOrderStatus (src/app/admin/orders/actions.ts) on every status change except the initial "pending" (which the order-confirmation email already covers). */
export async function sendOrderStatusEmail({
  email,
  orderNumber,
  status,
}: {
  email: string;
  orderNumber: string;
  status: string;
}): Promise<void> {
  const message = STATUS_COPY[status] ?? `Your order status is now: ${status}.`;

  const html = `
    <div style="font-family: -apple-system, sans-serif; max-width: 480px; margin: 0 auto; padding: 32px 24px;">
      <h1 style="font-size: 20px; font-weight: 600; color: #171717; margin: 0 0 4px; text-transform: capitalize;">Order ${status}</h1>
      <p style="font-size: 13px; color: #a3a3a3; font-family: monospace; margin: 0 0 16px;">${orderNumber}</p>
      <p style="font-size: 14px; color: #404040; line-height: 1.5; margin: 0;">${message}</p>
    </div>
  `;

  await sendEmail({ to: email, subject: `Order ${status} — ${orderNumber}`, html });
}
