import { asc } from "drizzle-orm";
import { db } from "@/db";
import { categories } from "@/db/schema/catalog";
import { Navbar } from "@/components/storefront/navbar";
import { Footer } from "@/components/storefront/footer";

export default async function StorefrontLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const categoryRows = await db
    .select({ id: categories.id, name: categories.name, slug: categories.slug })
    .from(categories)
    .orderBy(asc(categories.sortOrder), asc(categories.name));

  return (
    <>
      <Navbar categories={categoryRows} />
      <main>{children}</main>
      <Footer categories={categoryRows} />
    </>
  );
}
