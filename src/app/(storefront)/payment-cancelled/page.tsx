import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function PaymentCancelledPage() {
  return (
    <div className="mx-auto max-w-lg px-4 py-24 text-center sm:px-6">
      <h1 className="text-2xl font-semibold tracking-tight text-neutral-900">Payment cancelled</h1>
      <p className="mt-2 text-sm text-neutral-500">
        You cancelled the payment. Your order has been removed and no money was taken.
      </p>
      <div className="mt-8 flex justify-center gap-3">
        <Link href="/cart">
          <Button>Return to cart</Button>
        </Link>
        <Link href="/">
          <Button variant="outline">Continue shopping</Button>
        </Link>
      </div>
    </div>
  );
}
