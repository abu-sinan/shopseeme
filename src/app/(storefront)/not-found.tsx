import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function StorefrontNotFound() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center px-4 text-center">
      <p className="text-sm font-medium uppercase tracking-widest text-neutral-400">404</p>
      <h1 className="mt-3 text-2xl font-semibold tracking-tight text-neutral-900">
        We couldn&apos;t find that
      </h1>
      <p className="mt-2 text-sm text-neutral-500">
        It may have sold out, been removed, or the link might be outdated.
      </p>
      <Link href="/" className="mt-6">
        <Button>Continue shopping</Button>
      </Link>
    </div>
  );
}
