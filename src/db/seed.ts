import "dotenv/config";
import { eq } from "drizzle-orm";
import { db } from "./index";
import { categories, subcategories } from "./schema/catalog";
import { user } from "./schema/auth";
import { auth } from "@/lib/auth";

type SubcategorySeed = { name: string; code: string };

const CATEGORY_SEED: {
  name: string;
  slug: string;
  code: string;
  sortOrder: number;
  subcategories: SubcategorySeed[];
}[] = [
  {
    name: "Men",
    slug: "men",
    code: "MEN",
    sortOrder: 1,
    subcategories: [
      { name: "T-Shirt", code: "TSH" },
      { name: "Polo", code: "POL" },
      { name: "Shirt", code: "SHT" },
      { name: "Hoodie", code: "HOD" },
      // Panjabi and Pants both naively truncate to "PAN" — this is the
      // exact collision src/db/schema/catalog.ts's comment warns about.
      // Explicit codes here keep their SKUs distinct.
      { name: "Panjabi", code: "PAN" },
      { name: "Pants", code: "PNT" },
    ],
  },
  {
    name: "Women",
    slug: "women",
    code: "WOM",
    sortOrder: 2,
    subcategories: [
      { name: "Dresses", code: "DRS" },
      { name: "Tops", code: "TOP" },
      { name: "Hoodie", code: "HOD" },
    ],
  },
  { name: "Kids", slug: "kids", code: "KID", sortOrder: 3, subcategories: [] },
  { name: "Accessories", slug: "accessories", code: "ACC", sortOrder: 4, subcategories: [] },
  // Seeded as a real category row per the spec. In practice the public
  // /sale page should query "any product with a discounted variant" rather
  // than categoryId = Sale, so a Men's hoodie on sale still shows up under
  // Men *and* on /sale without being re-categorized. Flagging this now —
  // if you want /sale to instead be a strict, manually-curated category,
  // that's a one-line change in the storefront query, not the schema.
  { name: "Sale", slug: "sale", code: "SAL", sortOrder: 5, subcategories: [] },
];

function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

async function seedCategories() {
  for (const cat of CATEGORY_SEED) {
    const [inserted] = await db
      .insert(categories)
      .values({ name: cat.name, slug: cat.slug, code: cat.code, sortOrder: cat.sortOrder })
      // Only sortOrder is upserted on conflict — re-running seed against an
      // already-seeded database (e.g. retrofitting this onto an existing
      // production deploy) fixes display order without overwriting
      // name/code/description/image that may have been edited since via
      // the admin UI.
      .onConflictDoUpdate({
        target: categories.slug,
        set: { sortOrder: cat.sortOrder },
      })
      .returning();

    const categoryRow =
      inserted ?? (await db.query.categories.findFirst({ where: eq(categories.slug, cat.slug) }));

    if (!categoryRow) {
      console.warn(`⚠️ Could not find or create category "${cat.name}", skipping its subcategories`);
      continue;
    }

    for (const sub of cat.subcategories) {
      await db
        .insert(subcategories)
        .values({
          categoryId: categoryRow.id,
          name: sub.name,
          slug: slugify(sub.name),
          code: sub.code,
        })
        .onConflictDoNothing({ target: [subcategories.categoryId, subcategories.slug] });
    }
  }
  console.log("✅ Categories & subcategories seeded");
}

async function seedAdmin() {
  const adminEmail = process.env.SEED_ADMIN_EMAIL ?? "[email protected]";
  const adminPassword = process.env.SEED_ADMIN_PASSWORD ?? "ChangeMe123!";

  const existing = await db.query.user.findFirst({ where: eq(user.email, adminEmail) });

  if (existing) {
    // Already exists — still ensure role + verification, idempotently.
    // This matters specifically for an admin account that was seeded
    // before requireEmailVerification was enabled in src/lib/auth.ts:
    // without this, re-running seed wouldn't fix an existing admin stuck
    // with emailVerified=false, who'd otherwise be locked out by the new
    // check with no way to complete the OTP flow against an account they
    // can't interactively verify via a seed script.
    await db
      .update(user)
      .set({ role: "admin", emailVerified: true })
      .where(eq(user.email, adminEmail));
    console.log(`ℹ️  Admin already exists (${adminEmail}) — ensured role + email verified.`);
    return;
  }

  // Goes through Better Auth's own sign-up so the password is hashed the
  // same way it would be for a real user — never insert into `account`
  // by hand. role defaults to "customer" (input: false) and
  // emailVerified defaults to false, so both are promoted directly
  // afterward — the seeded admin must be able to log in immediately,
  // without completing email-OTP verification, since this script has no
  // way to receive that email interactively.
  await auth.api.signUpEmail({
    body: { email: adminEmail, password: adminPassword, name: "Admin" },
  });

  await db
    .update(user)
    .set({ role: "admin", emailVerified: true })
    .where(eq(user.email, adminEmail));

  console.log(`✅ Admin created — ${adminEmail} / ${adminPassword}`);
  console.log("   Change this password after your first login.");
}

async function main() {
  await seedCategories();
  await seedAdmin();
  process.exit(0);
}

main().catch((err) => {
  console.error("❌ Seed failed:", err);
  process.exit(1);
});
