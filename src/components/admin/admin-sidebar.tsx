"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { LayoutDashboard, FolderTree, Tags, Shirt, ShoppingCart, Users, X } from "lucide-react";
import { cn } from "@/lib/utils";

const NAV_ITEMS = [
  { href: "/admin", label: "Dashboard", icon: LayoutDashboard },
  { href: "/admin/categories", label: "Categories", icon: FolderTree },
  { href: "/admin/subcategories", label: "Subcategories", icon: Tags },
  { href: "/admin/products", label: "Products", icon: Shirt },
  { href: "/admin/orders", label: "Orders", icon: ShoppingCart },
  { href: "/admin/customers", label: "Customers", icon: Users },
];

function NavLinks({ pathname, onNavigate }: { pathname: string; onNavigate?: () => void }) {
  return (
    <nav className="flex flex-col gap-1">
      {NAV_ITEMS.map((item) => {
        const active =
          item.href === "/admin" ? pathname === "/admin" : pathname.startsWith(item.href);
        const Icon = item.icon;
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            className={cn(
              "flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors",
              active
                ? "bg-neutral-900 text-white"
                : "text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900"
            )}
          >
            <Icon className="h-4 w-4" />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}

export function AdminSidebar({
  mobileOpen,
  onMobileClose,
}: {
  mobileOpen: boolean;
  onMobileClose: () => void;
}) {
  const pathname = usePathname();

  // document doesn't exist during server rendering — the portal target
  // can only be used once mounted in the browser.
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const mobileDrawer = (
    <AnimatePresence>
      {mobileOpen && (
        <>
          <motion.div
            className="fixed inset-0 z-[100] bg-black/40 md:hidden"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onMobileClose}
          />
          <motion.div
            className="fixed left-0 top-0 z-[110] h-dvh w-64 bg-white shadow-xl md:hidden"
            initial={{ x: "-100%" }}
            animate={{ x: 0 }}
            exit={{ x: "-100%" }}
            transition={{ type: "spring", stiffness: 320, damping: 32 }}
          >
            <div className="flex items-center justify-between border-b border-neutral-200 px-4 py-4">
              <span className="text-lg font-semibold tracking-tight text-neutral-900">
                ShopSeeMe <span className="text-neutral-400">admin</span>
              </span>
              <button type="button" onClick={onMobileClose} aria-label="Close menu">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="p-4">
              <NavLinks pathname={pathname} onNavigate={onMobileClose} />
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );

  return (
    <>
      {/* Desktop — unchanged from before, just extracted into NavLinks */}
      <aside className="hidden w-60 flex-col border-r border-neutral-200 bg-white px-4 py-6 md:flex">
        <div className="mb-8 px-2 text-lg font-semibold tracking-tight text-neutral-900">
          ShopSeeMe <span className="text-neutral-400">admin</span>
        </div>
        <NavLinks pathname={pathname} />
      </aside>

      {/* Mobile — portaled to document.body for the same reason as the
          storefront navbar's drawer: escaping any ancestor stacking
          context (e.g. backdrop-blur) that could break fixed-position
          rendering on some mobile browsers. */}
      {mounted && createPortal(mobileDrawer, document.body)}
    </>
  );
}
