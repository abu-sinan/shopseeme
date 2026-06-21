import type { ReactNode } from "react";
import Link from "next/link";

export function ProductSection({
  title,
  viewAllHref,
  children,
}: {
  title: string;
  viewAllHref?: string;
  children: ReactNode;
}) {
  return (
    <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="mb-6 flex items-end justify-between">
        <h2 className="text-2xl font-semibold tracking-tight text-neutral-900">{title}</h2>
        {viewAllHref && (
          <Link href={viewAllHref} className="text-sm font-medium text-neutral-600 hover:text-neutral-900">
            View all
          </Link>
        )}
      </div>
      {children}
    </section>
  );
}
