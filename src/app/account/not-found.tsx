import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function AccountNotFound() {
  return (
    <div className="flex min-h-[50vh] flex-col items-center justify-center px-4 text-center">
      <p className="text-sm font-medium uppercase tracking-widest text-neutral-400">404</p>
      <h1 className="mt-3 text-xl font-semibold text-neutral-900">Not found</h1>
      <p className="mt-2 text-sm text-neutral-500">
        That order doesn&apos;t exist, or isn&apos;t associated with your account.
      </p>
      <Link href="/account" className="mt-6">
        <Button variant="outline">Back to my account</Button>
      </Link>
    </div>
  );
}
