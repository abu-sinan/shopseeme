import Link from "next/link";
import { ArrowRight } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export function StatCard({
  label,
  value,
  icon: Icon,
  href,
}: {
  label: string;
  value: string | number;
  icon: LucideIcon;
  href?: string;
}) {
  const inner = (
    <div
      className={cn(
        "rounded-lg border border-neutral-200 bg-white p-5 transition-all",
        href && "group hover:border-neutral-300 hover:shadow-sm"
      )}
    >
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-neutral-500">{label}</p>
        <Icon className="h-4 w-4 text-neutral-400" />
      </div>
      <div className="mt-2 flex items-end justify-between">
        <p className="text-2xl font-semibold text-neutral-900">{value}</p>
        {href && (
          <ArrowRight className="h-4 w-4 text-neutral-300 transition-transform group-hover:translate-x-0.5 group-hover:text-neutral-500" />
        )}
      </div>
    </div>
  );

  if (href) {
    return (
      <Link href={href} className="block">
        {inner}
      </Link>
    );
  }
  return inner;
}
