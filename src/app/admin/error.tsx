"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/button";

export default function AdminError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="flex min-h-[50vh] flex-col items-center justify-center text-center">
      <p className="text-sm font-medium uppercase tracking-widest text-neutral-400">Error</p>
      <h1 className="mt-3 text-xl font-semibold text-neutral-900">Something went wrong</h1>
      <p className="mt-2 text-sm text-neutral-500">
        This section failed to load. Please try again.
      </p>
      <Button onClick={() => reset()} className="mt-6">
        Try again
      </Button>
    </div>
  );
}
