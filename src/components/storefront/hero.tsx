import Link from "next/link";

export function Hero({ primaryCategorySlug }: { primaryCategorySlug?: string }) {
  return (
    <section className="relative overflow-hidden bg-neutral-900">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_20%,rgba(255,255,255,0.08),transparent_50%),radial-gradient(circle_at_80%_60%,rgba(255,255,255,0.06),transparent_50%)]" />
      <div className="relative mx-auto flex max-w-7xl flex-col items-start px-4 py-24 sm:px-6 sm:py-32 lg:px-8">
        <p className="text-sm font-medium uppercase tracking-widest text-neutral-400">
          New season
        </p>
        <h1 className="mt-4 max-w-2xl text-4xl font-semibold tracking-tight text-white sm:text-6xl">
          Clothing built for how you actually live.
        </h1>
        <p className="mt-6 max-w-md text-base text-neutral-300">
          Premium fabrics, considered fits, and cash on delivery on every order — no surprises at
          checkout.
        </p>
        <div className="mt-8 flex gap-4">
          <Link
            href={primaryCategorySlug ? `/${primaryCategorySlug}` : "/"}
            className="rounded-md bg-white px-6 py-3 text-sm font-medium text-neutral-900 transition-colors hover:bg-neutral-100"
          >
            Shop now
          </Link>
          <Link
            href="/sale"
            className="rounded-md border border-neutral-700 px-6 py-3 text-sm font-medium text-white transition-colors hover:bg-neutral-800"
          >
            View sale
          </Link>
        </div>
      </div>
    </section>
  );
}
