import Link from "next/link";

type Category = { id: string; name: string; slug: string };

export function CategoryTiles({ categories }: { categories: Category[] }) {
  if (categories.length === 0) return null;

  return (
    <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
      <h2 className="text-2xl font-semibold tracking-tight text-neutral-900">Shop by category</h2>
      <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
        {categories.map((category) => (
          <Link
            key={category.id}
            href={`/${category.slug}`}
            className="group flex aspect-square flex-col items-center justify-center rounded-lg bg-neutral-100 text-center transition-colors hover:bg-neutral-200"
          >
            <span className="text-sm font-medium text-neutral-900">{category.name}</span>
          </Link>
        ))}
      </div>
    </section>
  );
}
