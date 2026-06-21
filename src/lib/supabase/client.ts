import { createClient } from "@supabase/supabase-js";

if (!process.env.NEXT_PUBLIC_SUPABASE_URL) {
  throw new Error("NEXT_PUBLIC_SUPABASE_URL is not set.");
}
if (!process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
  throw new Error("NEXT_PUBLIC_SUPABASE_ANON_KEY is not set.");
}

/**
 * Public anon-key client — safe to ship to the browser, unlike
 * src/lib/supabase/server.ts's service-role client. This app's actual
 * data access goes through Drizzle + Server Actions; this client exists
 * solely to subscribe to Realtime Broadcast channels.
 */
export const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
);
