import { createClient } from "@supabase/supabase-js";

if (!process.env.NEXT_PUBLIC_SUPABASE_URL) {
  throw new Error("NEXT_PUBLIC_SUPABASE_URL is not set.");
}
if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
  throw new Error("SUPABASE_SERVICE_ROLE_KEY is not set.");
}

/**
 * Service-role client — bypasses Row Level Security entirely. Server-only:
 * never import this from a Client Component, and never expose
 * SUPABASE_SERVICE_ROLE_KEY via a NEXT_PUBLIC_* variable. Every action
 * that touches this already calls requireAdmin() first, so access is
 * still gated even though this client itself has no restrictions.
 */
export const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY,
  { auth: { persistSession: false } }
);

export const PRODUCT_IMAGES_BUCKET = "product-images";
