import { supabaseAdmin } from "@/lib/supabase/server";

/**
 * Sends a minimal "something changed, please refetch" ping over a public
 * Supabase Realtime Broadcast channel. No order data — not even a status
 * value — travels over the channel itself; clients that receive the ping
 * call router.refresh() to pull authoritative (and ownership-checked)
 * data from the server again. Realtime here is purely an invalidation
 * signal layered on top of normal server-rendered pages, never the
 * source of truth.
 *
 * Public, not private, channels are used deliberately: Supabase's private
 * channel authorization model checks RLS policies against a Supabase
 * Auth JWT, and this app authenticates with Better Auth instead — there's
 * no Supabase session to authorize against without a much larger
 * integration effort. Since the payload carries no sensitive data, a
 * public channel is an acceptable, honest trade-off — see SETUP.md.
 *
 * supabase-js's channel.send() is documented to fail when called without
 * first subscribing, so this subscribes, sends once subscribed, then
 * tears the channel down — rather than calling send() directly.
 */
export async function broadcastUpdate(channelName: string, event: string): Promise<void> {
  const channel = supabaseAdmin.channel(channelName);

  await new Promise<void>((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      supabaseAdmin.removeChannel(channel);
      resolve();
    };

    // Realtime being briefly unavailable should never hang (or fail) the
    // admin action that triggered this — give it a few seconds, then
    // give up quietly.
    const timeout = setTimeout(() => {
      console.error(`Realtime broadcast to "${channelName}" timed out`);
      finish();
    }, 5000);

    channel.subscribe((status) => {
      if (status === "SUBSCRIBED") {
        channel
          .send({ type: "broadcast", event, payload: { at: Date.now() } })
          .finally(() => {
            clearTimeout(timeout);
            finish();
          });
      } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED") {
        console.error(`Realtime broadcast failed for channel "${channelName}": ${status}`);
        clearTimeout(timeout);
        finish();
      }
    });
  });
}
