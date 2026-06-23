import Link from "next/link";
import { XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function PaymentFailedPage() {
  return (
    <div className="mx-auto max-w-lg px-4 py-24 text-center sm:px-6">
      <XCircle className="mx-auto h-12 w-12 text-red-500" />
      <h1 className="mt-4 text-2xl font-semibold tracking-tight text-neutral-900">
        Payment failed
      </h1>
      <p className="mt-2 text-sm text-neutral-500">
        Your card couldn&apos;t be charged. Your order has been cancelled and no money was taken.
      </p>
      <div className="mt-8 flex justify-center gap-3">
        <Link href="/cart">
          <Button>Try again</Button>
        </Link>
        <Link href="/">
          <Button variant="outline">Continue shopping</Button>
        </Link>
      </div>
    </div>
  );
}
