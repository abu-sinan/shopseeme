"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Radio } from "lucide-react";
import { supabase } from "@/lib/supabase/client";

export function RealtimeOrderListener({ orderId }: { orderId: string }) {
  const router = useRouter();
  const [isLive, setIsLive] = useState(false);

  useEffect(() => {
    const channel = supabase
      .channel(`order-${orderId}`)
      .on("broadcast", { event: "status_changed" }, () => {
        router.refresh();
      })
      .subscribe((status) => setIsLive(status === "SUBSCRIBED"));

    return () => {
      supabase.removeChannel(channel);
    };
  }, [orderId, router]);

  return (
    <span className="inline-flex items-center gap-1.5 text-xs text-neutral-400">
      <Radio className={`h-3 w-3 ${isLive ? "text-green-500" : "text-neutral-300"}`} />
      {isLive ? "Live updates on" : "Connecting..."}
    </span>
  );
}
