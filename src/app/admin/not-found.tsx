import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function AdminNotFound() {
  return (
    <div className="flex min-h-[50vh] flex-col items-center justify-center text-center">
      <p className="text-sm font-medium uppercase tracking-widest text-neutral-400">404</p>
      <h1 className="mt-3 text-xl font-semibold text-neutral-900">Not found</h1>
      <p className="mt-2 text-sm text-neutral-500">
        That record doesn&apos;t exist or may have been deleted.
      </p>
      <Link href="/admin" className="mt-6">
        <Button variant="outline">Back to dashboard</Button>
      </Link>
    </div>
  );
}
