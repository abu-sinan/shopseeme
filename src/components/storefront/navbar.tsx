"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { Menu, Search, ShoppingBag, User, X } from "lucide-react";
import { useCartStore } from "@/store/cart-store";
import { authClient } from "@/lib/auth-client";

type NavCategory = { id: string; name: string; slug: string };

export function Navbar({ categories }: { categories: NavCategory[] }) {
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState("");

  // document doesn't exist during server rendering — the portal target
  // can only be used once mounted in the browser.
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  // Selector function (not the whole store) so this component only
  // re-renders when the cart's item count actually changes, not on every
  // unrelated cart mutation.
  const totalItems = useCartStore((state) => state.totalItems());

  const { data: session } = authClient.useSession();

  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!query.trim()) return;
    router.push(`/search?q=${encodeURIComponent(query.trim())}`);
    setSearchOpen(false);
    setQuery("");
  }

  const mobileMenu = (
    <AnimatePresence>
      {mobileOpen && (
        <>
          <motion.div
            className="fixed inset-0 z-[100] bg-black/40 lg:hidden"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setMobileOpen(false)}
          />
          <motion.div
            className="fixed left-0 top-0 z-[110] h-dvh w-72 bg-white shadow-xl lg:hidden"
            initial={{ x: "-100%" }}
            animate={{ x: 0 }}
            exit={{ x: "-100%" }}
            transition={{ type: "spring", stiffness: 320, damping: 32 }}
          >
            <div className="flex items-center justify-between border-b border-neutral-200 p-4">
              <span className="text-lg font-semibold">ShopSeeMe</span>
              <button type="button" onClick={() => setMobileOpen(false)} aria-label="Close menu">
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex flex-col p-4">
              {categories.map((category) => (
                <Link
                  key={category.id}
                  href={`/${category.slug}`}
                  className="border-b border-neutral-100 py-3 text-sm font-medium text-neutral-700"
                  onClick={() => setMobileOpen(false)}
                >
                  {category.name}
                </Link>
              ))}
            </nav>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );

  return (
    <header className="sticky top-0 z-40 border-b border-neutral-200 bg-white/95 backdrop-blur supports-[backdrop-filter]:bg-white/80">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-2">
          <button
            type="button"
            className="-ml-2 p-2 lg:hidden"
            onClick={() => setMobileOpen(true)}
            aria-label="Open menu"
          >
            <Menu className="h-5 w-5" />
          </button>
          <Link href="/" className="text-lg font-semibold tracking-tight text-neutral-900">
            ShopSeeMe
          </Link>
        </div>

        <nav className="hidden items-center gap-8 lg:flex">
          {categories.map((category) => (
            <Link
              key={category.id}
              href={`/${category.slug}`}
              className="text-sm font-medium text-neutral-700 transition-colors hover:text-neutral-900"
            >
              {category.name}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-1">
          <button
            type="button"
            className="p-2 text-neutral-700 hover:text-neutral-900"
            onClick={() => setSearchOpen((v) => !v)}
            aria-label="Search"
          >
            <Search className="h-5 w-5" />
          </button>
          <Link
            href={session ? "/account" : "/login"}
            className="flex items-center gap-1.5 p-2 text-neutral-700 hover:text-neutral-900"
            aria-label="Account"
          >
            {session && (
              <span className="hidden text-sm font-medium lg:inline">
                {session.user.name.split(" ")[0]}
              </span>
            )}
            <User className="h-5 w-5" />
          </Link>
          <Link
            href="/cart"
            className="relative p-2 text-neutral-700 hover:text-neutral-900"
            aria-label="Cart"
          >
            <ShoppingBag className="h-5 w-5" />
            {totalItems > 0 && (
              <span className="absolute right-0.5 top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-neutral-900 px-1 text-[10px] font-medium text-white">
                {totalItems}
              </span>
            )}
          </Link>
        </div>
      </div>

      <AnimatePresence>
        {searchOpen && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden border-t border-neutral-200 bg-white"
          >
            <form onSubmit={handleSearchSubmit} className="mx-auto max-w-7xl px-4 py-4 sm:px-6 lg:px-8">
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search products or SKU..."
                autoFocus
                className="w-full rounded-md border border-neutral-300 px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-neutral-900"
              />
            </form>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Portaled to document.body — escapes this header's own
          backdrop-blur stacking context, which is what was causing the
          drawer to render with a see-through background on some mobile
          browsers. */}
      {mounted && createPortal(mobileMenu, document.body)}
    </header>
  );
}
