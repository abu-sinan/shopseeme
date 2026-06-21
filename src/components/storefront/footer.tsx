import Link from "next/link";

type FooterCategory = { id: string; name: string; slug: string };

export function Footer({ categories }: { categories: FooterCategory[] }) {
  return (
    <footer className="border-t border-neutral-200 bg-neutral-50">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-10 sm:grid-cols-3">
          <div>
            <span className="text-lg font-semibold tracking-tight text-neutral-900">
              ShopSeeMe
            </span>
            <p className="mt-3 max-w-xs text-sm text-neutral-500">
              Premium clothing, delivered to your door. Cash on delivery available on every
              order.
            </p>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-neutral-900">Shop</h3>
            <ul className="mt-3 space-y-2">
              {categories.map((category) => (
                <li key={category.id}>
                  <Link
                    href={`/${category.slug}`}
                    className="text-sm text-neutral-500 hover:text-neutral-900"
                  >
                    {category.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-neutral-900">Account</h3>
            <ul className="mt-3 space-y-2">
              <li>
                <Link href="/login" className="text-sm text-neutral-500 hover:text-neutral-900">
                  Sign in
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 border-t border-neutral-200 pt-6 text-sm text-neutral-500">
          © {new Date().getFullYear()} ShopSeeMe. All rights reserved.
        </div>
      </div>
    </footer>
  );
}
