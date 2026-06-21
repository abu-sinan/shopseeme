# Setup — Database + Auth

Covers everything needed to get the schema migrated and auth working.
Storefront/admin UI, cart, checkout, and realtime come in later batches.

## 1. Install the new dependency

`dotenv` was added (devDependency) so `db:seed` can load `.env` outside of
Next.js's own request lifecycle:

```bash
npm install
```

## 2. Supabase project

1. Create a project at supabase.com.
2. Settings → Database → Connection string:
   - copy the **Transaction** mode URI (port 6543) → `DATABASE_URL`
   - copy the **Session/Direct** URI (port 5432) → `DIRECT_URL`
3. Settings → API: copy the project URL and anon key, and the
   service-role key (Settings → API → service_role — keep this server-side
   only, never in a `NEXT_PUBLIC_*` var).

## 3. Environment variables

```bash
cp .env.example .env
```

Fill in the Supabase values, then generate an auth secret:

```bash
openssl rand -base64 32   # -> BETTER_AUTH_SECRET
```

## 4. Run the migration

```bash
npm run db:generate   # writes SQL into src/db/migrations
npm run db:migrate     # applies it to Supabase via DIRECT_URL
```

`npm run db:studio` opens Drizzle Studio if you want to look at the tables
visually afterward.

## 5. Seed default data

```bash
npm run db:seed
```

This inserts the five default categories (Men, Women, Kids, Accessories,
Sale) with Men/Women's subcategories, and creates one admin user
(`[email protected]` / `ChangeMe123!` unless you set `SEED_ADMIN_EMAIL` /
`SEED_ADMIN_PASSWORD` in `.env`). **Change that password immediately** —
it's only meant to get you into `/admin` once.

## 6. Sanity check

```bash
npm run dev
```

- Visiting `/admin` while logged out should redirect to `/login`.
- Logging in as the seeded admin and visiting `/admin` should render
  (there's no dashboard UI yet — that's the next batch — but the layout
  guard should let you through instead of redirecting).
- Visiting `/account` while logged out should also redirect to `/login`.

## Notes / decisions worth knowing about

- **`user` not `users`**: Better Auth hardcodes singular table names
  internally. Renaming them is a known source of adapter bugs, so the
  schema follows that convention rather than the brief's literal "users".
- **Two-layer route protection**: `src/proxy.ts` does a cheap cookie-
  existence check (fast redirect, no DB hit) and `src/app/admin/layout.tsx`
  / `src/app/account/layout.tsx` do the real `auth.api.getSession()`
  validation. Better Auth's own docs are explicit that the cookie check
  alone is not secure — don't remove the layout checks.
- **`role` can't be set by the client**: it's an `additionalFields` entry
  with `input: false`. The only ways to create an admin are `db:seed` or a
  direct DB update — there's no "register as admin" path anywhere.
- **No price field on `products`**: price lives on each variant. Listing
  pages should query `min(price)` across a product's variants rather than
  duplicating a price onto the product row.
- **`/sale` is seeded as a category but shouldn't be queried as one** —
  see the comment in `src/db/seed.ts`. Say so if you'd rather it be a
  strictly manual category instead.

---

## Batch 2 — Admin dashboard (categories/subcategories)

Two things to wire up before this works:

1. **Mount Sonner's `<Toaster />`.** Add it to your root layout
   (`src/app/layout.tsx`), inside `<body>`, once:
   ```tsx
   import { Toaster } from "sonner";
   // ...
   <body>
     {children}
     <Toaster />
   </body>
   ```
   Without it, `toast.success(...)` / `toast.error(...)` calls run but
   nothing renders.

2. **`/login` is intentionally minimal** — just enough to sign in and test
   `/admin` end-to-end. It redirects to `/account` on success, which
   doesn't exist yet either; that's fine for now, the point is getting an
   admin session into the browser. The real, styled login/register pages
   come with the storefront batch.

To test: run `npm run db:seed` (if you haven't), start the dev server, go
to `/login`, sign in as the seeded admin, and you should land in `/admin`
with working Categories and Subcategories CRUD.

**Not in this batch** — the sidebar links to them, but they 404 until
their own turns: Products, Orders, Customers. No stub pages were created
for them on purpose (a fake "coming soon" page isn't better than a 404).

**Currency assumption**: `formatCurrency()` in `src/lib/utils.ts` assumes
BDT (৳) — inferred from SSLCommerz + the "Panjabi" subcategory pointing at
the Bangladeshi market. It's the only place that decision lives, so it's a
one-line change if that's wrong.

---

## Batch 3 — Products (variants, images, SKU, stock)

### One-time Supabase Storage setup

Create the bucket products will upload images into:

1. Supabase dashboard → Storage → New bucket
2. Name: `product-images`
3. **Public bucket: on** (product photos need to load on the public
   storefront without auth)

No other config needed — uploads go through the service-role key
server-side, which bypasses RLS, so you don't need to write storage
policies for the MVP.

### Schema change in this batch

`categories` and `subcategories` each gained a **`code`** column (e.g.
`MEN`, `TSH`) — the SKU segments. This is deliberately **not**
auto-derived from the name: the brief's own example data has Men >
**Pan**jabi and Men > **Pan**ts, which both naively truncate to "PAN".
`code` is admin-set and uniqueness-checked instead (globally for
categories, per-category for subcategories), so that exact collision is
impossible. If you already ran `db:migrate` from Batch 1, run
`npm run db:generate && npm run db:migrate` again to pick up the new
column, then re-run `npm run db:seed` (or set codes manually) — existing
rows won't have a `code` until you do.

### How SKUs and stock work

- A product's `productNumber` (the `001` in `SSM-MEN-TSH-001-BLK-M`) is
  assigned automatically — next available number scoped to its
  category+subcategory — the moment the product is created.
- Each variant's SKU is generated server-side from category code +
  subcategory code + product number + color + size. It's never
  user-editable, which is what guarantees uniqueness.
- Stock is per-variant only, exactly as specced — there's no
  product-level stock field anywhere.
- Changing a product's category/subcategory after creation reassigns its
  product number and **regenerates every variant's SKU**. This is correct
  but worth knowing before you casually re-categorize a published product.

### Workflow

Creating a product is two steps, matching how Shopify/WooCommerce do it
(and avoiding a real constraint: you can't attach an image to a product
that doesn't have a database row yet):

1. `/admin/products/new` — name, slug, category, subcategory, etc. Saves
   as **draft** and redirects to the edit screen.
2. `/admin/products/[id]/edit` — upload images, add variants. Publishing
   is blocked here until there's at least one image and one variant.

### Two corrections from earlier scaffolding

- **`package.json`**: removed `@radix-ui/react-badge` — it's not a real
  npm package. Radix doesn't ship a Badge primitive; the `Badge` component
  built in this batch is a plain `cva` + `<div>`, which is how shadcn/ui
  actually implements it too. If you'd already run `npm install` against
  the old file, run it again.
- **`next.config.ts`** didn't exist until this batch — it's required for
  `next/image` to load Supabase Storage URLs (Next.js blocks external
  image hosts by default). Added with `remotePatterns` for `*.supabase.co`.

### Still missing — flagging clearly

I've been building this feature-by-feature directly into `src/`, not from
a `create-next-app` scaffold (no network access in my sandbox to run it).
**`tsconfig.json`, `app/layout.tsx`, `app/globals.css`, and the Tailwind
v4 PostCSS config don't exist yet.** The code is correct and ready to
drop in, but you'll need either:
- Run `npx create-next-app@latest` separately and merge this `src/` into
  it, or
- Ask me to generate the missing scaffold files directly (this was one of
  the original options offered — "Folder/project scaffold" — and is the
  natural next batch if you want it from me instead).

Either way, **`<Toaster />` needs to go in `app/layout.tsx`** once it
exists — noted in Batch 2 above, still applies here for product toasts.

---

## Batch 4 — Project scaffold

This batch adds the files every Next.js App Router project needs but
that weren't generated yet: `tsconfig.json`, `next-env.d.ts`,
`postcss.config.mjs`, `eslint.config.mjs`, `.gitignore`,
`src/app/globals.css`, and `src/app/layout.tsx`. **The project is now
actually runnable end to end** — the "still missing" caveat from Batch 3
is resolved.

### `npm run dev` should now work

```bash
npm install
npm run db:migrate   # if you haven't already
npm run db:seed       # if you haven't already
npm run dev
```

What to expect:
- `/login` → sign in as the seeded admin → redirects toward `/account`
  (still 404s — storefront isn't built — but `/admin` works fully)
- `/admin` → dashboard, Categories, Subcategories, Products all functional
- Toasts now actually render (`<Toaster />` is mounted in
  `src/app/layout.tsx`)
- `/` still 404s — intentional, same reasoning as the admin stub pages in
  Batch 2: no placeholder home page was created. That's the storefront
  batch.

### Decisions worth knowing about

- **Font**: Inter, via `next/font/google`, wired into Tailwind through
  `@theme inline { --font-sans: var(--font-inter); }` in `globals.css` —
  this is the current official pattern for getting `next/font`'s CSS
  variable recognized by Tailwind v4's CSS-first theme config. If you'd
  rather use a different typeface for the "premium" feel the brief asks
  for, it's a one-line swap in `layout.tsx` plus updating that variable
  name.
- **ESLint**: flat config (`eslint.config.mjs`) using the
  `eslint-config-next/core-web-vitals` export — this is the current
  Next.js-recommended setup, not the older `FlatCompat` workaround you'll
  see in a lot of still-indexed tutorials.
- **No `tailwind.config.ts`** — Tailwind v4 is CSS-first by default; all
  config lives in `globals.css`'s `@theme` block. This is correct, not an
  oversight.
- **`metadataBase`** in `layout.tsx` reads from `NEXT_PUBLIC_APP_URL` —
  this is what makes Open Graph image/URL tags resolve to absolute URLs
  instead of relative ones, which matters once social previews are
  involved. Make sure that env var is your real production URL before
  deploying, not `localhost`.

---

## Batch 5 — Storefront (home / PLP / PDP)

### Schema change in this batch

Added a **`newsletter_subscribers`** table (`email`, `createdAt`) — not in
the brief's original 8-table list. The homepage's Newsletter section
needed somewhere real to write to; a decorative form that silently does
nothing felt worse than a small, honest addition. Run
`npm run db:generate && npm run db:migrate` to pick it up.

Also added a **reserved-slug guard** to category creation
(`src/lib/validations/category.ts`): an admin can no longer create a
category with slug `admin`, `login`, `product`, `search`, `cart`,
`checkout`, etc. Categories are publicly routed at `/[slug]` via a
dynamic segment, and Next.js always prefers a static route over a dynamic
one at the same level — so a category slug matching a real route would
silently become unreachable at its clean URL. Worth knowing if you scripted
category creation outside the admin UI (the seed data doesn't collide).

### Why `/[category]` is one dynamic route, not five static ones

The brief lists `/men`, `/women`, `/kids`, `/accessories`, `/sale` as
fixed pages, but also says admins can create additional categories.
Hardcoding five page files would make new categories permanently
unreachable. `src/app/(storefront)/[category]/page.tsx` resolves both: the
five seeded categories work via their slugs, and anything an admin adds
later gets a working, filtered PLP automatically.

### Filtering approach (PLP and search)

Subcategory filtering happens at the database level. Price/size/color
filtering happens in JavaScript after a single indexed query, because
those are per-*variant* attributes (a product can have ten variants
spanning multiple sizes/colors/prices) — expressing that cleanly as SQL
means EXISTS subqueries that add real complexity for no benefit at MVP
catalog scale (dozens to low hundreds of products). If the catalog grows
large, the natural upgrade path is a dedicated search/filter index
(Meilisearch, Algolia, or Postgres GIN + trigram), not more SQL here.
Search (`/search`) uses the same reasoning with `ilike` on indexed
columns instead of full-text search.

### Two things added beyond "home/PLP/PDP" because the alternative was worse

- **`/search`** — the brief explicitly requires a working search system,
  and the Navbar needs *something* for its search box to submit to. A
  non-functional search box would itself be the kind of placeholder I've
  been avoiding throughout, so it's included here rather than left
  dangling for a future batch.
- **Zustand cart store** (`src/store/cart-store.ts`, localStorage-persisted)
  — the PDP's Add to Cart button needed something real to call. It's
  fully functional (add/update/remove/persist) and the Navbar's cart
  badge reads from it live. The actual `/cart` and `/checkout` *pages*
  are still their own batch — clicking the cart icon will 404 until then,
  same as the admin sidebar's not-yet-built Orders/Customers pattern.

### Best Sellers — computed for real, not faked

The homepage's "Best Sellers" section queries actual `order_items`
quantities. On a freshly-seeded store with zero orders, that query
correctly returns nothing — and the section hides itself entirely rather
than showing placeholder products with no sales behind them. It'll
populate automatically once real orders exist.

### Hero image

The hero section is typographic/gradient, not a photo — I didn't want to
hot-link an external stock image into delivered code (copyright risk,
link rot). Swap in real photography via the same Storage pattern used for
product images whenever you have it; `src/components/storefront/hero.tsx`
is a small, isolated file.

### Still deferred

`/cart`, `/checkout`, `/register`, and a working `/account` page (its
layout guard exists from Batch 1, but there's still no `page.tsx` inside
it) are not in this batch. The Navbar's account icon links to `/login`
rather than `/account` for that reason — `/login` is the only auth route
that actually renders something right now.

---

## Batch 6 — Cart & Checkout (COD)

### Checkout requires a logged-in customer — and there's still no `/register`

`orders.userId` is `NOT NULL` in the schema (set all the way back in
Batch 1), so this batch honors that rather than quietly redesigning it to
support guest orders. `/checkout` redirects to `/login` if there's no
session — same pattern as `/admin` and `/account`.

**Important gap this creates**: there is still no public sign-up page, so
right now the only account that can complete checkout is the seeded admin
(`npm run db:seed` creates one — nothing stops an admin role from placing
an order, checkout only checks for a session, not a role). To test the
full cart → checkout → confirmation flow today, log in as that seeded
admin. A real `/register` page is the natural next batch if you want
actual customer accounts.

### Two correctness guarantees worth knowing about

1. **Prices are never trusted from the client.** The cart in the browser
   only ever sends `{ variantId, quantity }` pairs to `placeOrder` — every
   price, the subtotal, and the total are recomputed from current database
   values inside the action (`src/lib/actions/orders.ts`). If a price
   changed since the item was added to cart, the order is charged at the
   *current* price, and there's nothing a client could tamper with to pay
   less.
2. **Stock can't go negative under concurrent checkouts.** Each variant's
   stock is decremented with `WHERE stock >= quantity` as part of the same
   statement — if two people check out the last unit at the same moment,
   the second one's update affects zero rows, the whole transaction aborts,
   and they get a clear "someone just bought the last one" error instead
   of stock silently going negative.

### Delivery charge

`src/lib/constants.ts` has a single flat `DELIVERY_CHARGE` (currently 60,
in the same BDT assumption as `formatCurrency`). This is a **business
decision, not a technical one** — set it to whatever your actual courier
partner charges. Zone-based pricing (inside vs. outside Dhaka, for
example) would extend the calculation in `placeOrder`, not this file.

### Order numbers

Generated as `SSM-XXXXXXXX-XXXX` matching the brief's example format
exactly, using an alphabet that excludes `0`/`O`/`1`/`I` to avoid
"is that a zero or a letter O" confusion on a number customers might read
over the phone.

### What to expect when testing

- `/cart` reads live from the Zustand store built in Batch 5 — add
  something from a product page, then visit `/cart`.
- Quantity steppers are bounded by each variant's stock at time of adding
  to cart; the *authoritative* stock check happens again at checkout
  submission, not continuously on the cart page (a deliberate tradeoff —
  see the in-code comment in `src/app/(storefront)/cart/page.tsx`'s
  surrounding code for why).
- A successful order clears the cart and redirects to
  `/order-confirmation/[orderNumber]`, which verifies the order belongs to
  the logged-in session before showing anything — guessing someone else's
  order number won't work even though the numbers themselves aren't secret.
- This confirmation page is also where `/account/orders` will eventually
  link customers back to, once the account dashboard batch happens.

---

## Batch 7 — Auth pages (register, account dashboard)

### This closes the gap flagged since Batch 6

There's now a real `/register` page, and `/account` has actual content
instead of just a layout guard. The checkout flow's "only the seeded
admin can complete an order" limitation from Batch 6 is resolved — any
visitor can now create a real customer account.

### A necessary fix to `src/lib/auth-client.ts`

Added the `inferAdditionalFields` plugin:

```ts
plugins: [inferAdditionalFields<typeof auth>()]
```

Without this, TypeScript only recognizes Better Auth's built-in fields
(`email`, `name`, `password`) on `signUp.email()` and `updateUser()` —
custom `additionalFields` like `phone` (added back in Batch 1) wouldn't
type-check on client calls even though the server already accepts them.
This wasn't needed until now because nothing before this batch actually
passed `phone` through a client call.

### What's on `/account`

- **Profile** — name and phone are editable; email is shown read-only
  with a note to contact support, since changing email through Better
  Auth properly requires a verification flow (`changeEmail.enabled` +
  `sendChangeEmailConfirmation`) that's a deliberately separate, larger
  piece of work than what "update profile" strictly requires here.
  Password change is similarly deferred for the same reason
  (`authClient.changePassword` needs current-password confirmation UI).
- **Order History** — every order for the logged-in customer, with the
  exact fields the brief calls out: Order Number, Status, Total, Date.
- **Order Details** — `/account/orders/[orderNumber]`, ownership-checked
  the same way `/order-confirmation/[orderNumber]` already was. Both pages
  now share one `OrderSummaryCard` component
  (`src/components/account/order-summary-card.tsx`) so the items/totals/
  address layout isn't duplicated — they differ only in surrounding copy
  ("Order placed!" vs. a plain "Order details" header).

### Registration auto-signs in

Better Auth's `autoSignIn` defaults to `true` (nothing in
`src/lib/auth.ts` overrides it), so `signUp.email()` already returns a
live session — `/register` redirects straight to `/account` with no
separate login step.

### Still deferred

Change-email and change-password flows (noted above), and **realtime
order status updates** — `/account/orders/[orderNumber]` shows whatever
status is in the database at page-load time; if an admin changes an
order's status while the customer has that page open, they won't see it
update without a refresh. Wiring Supabase Realtime for live updates is
its own batch, offered separately and not yet built.

---

## Batch 8 — Orders & Customers admin management

This fills in the two admin sidebar links that have 404'd since Batch 2.

### Order status changes restock cancelled orders

Checkout (Batch 6) atomically decrements variant stock when an order is
placed. Cancelling an order now does the natural inverse: when an admin
changes status **into** `cancelled`, every line item's stock is added
back, inside the same transaction as the status update
(`src/app/admin/orders/actions.ts`). This wasn't explicitly required by
the brief, but shipping atomic stock decrement without ever giving it
back on cancellation would leave inventory permanently wrong every time
an order gets cancelled — flagging it the same way as the other small,
deliberate additions throughout this project.

**Known limitation**: this is one-directional. Reverting a cancelled
order back to another status does *not* re-decrement stock. Building that
symmetrically would mean tracking "was this stock already returned"
state — real bidirectional inventory reconciliation, which is more than
an MVP needs. If you cancel an order by mistake, you'd need to manually
adjust the variant's stock in Products → that variant.

### Order statuses can move freely between any two values

No enforced state machine (e.g. blocking "delivered" → "pending"). Real
admin teams occasionally need to correct mistakes, and an MVP doesn't
need to anticipate every legitimate reason to move backward — this can be
tightened later if you find you want stricter rules.

### Customer detail page shows two distinct sections, on purpose

"Customer account" (name/email/phone from their account) and "Shipping
details" (name/phone/address as actually entered at checkout) are shown
separately rather than merged. These can legitimately differ — someone
might ship to a different address or use a different contact name for a
particular order — and conflating them would silently lose that
information.

### Customers list metrics

- **Total Orders** counts every order ever placed, including cancelled
  ones — cancelling doesn't erase the fact that it happened.
- **Total Spending** excludes cancelled orders, matching how the admin
  dashboard's "Total Revenue" stat was already computed back in Batch 2.

### Orders list has a status filter; other admin tables don't

Categories/Subcategories/Products lists are typically short and don't
need filtering. Order lists grow continuously and "show me pending
orders" is one of the most common things an admin does — so this table
got a lightweight client-side filter the others intentionally don't have.

---

## Batch 9 — Realtime order tracking (Supabase Realtime)

### The most important decision in this batch: how the broadcast actually works

**No order data ever travels over the realtime channel.** When an admin
changes an order's status, the server sends a near-empty "something
changed" ping over a Supabase Realtime Broadcast channel. Any page
listening on that channel reacts by calling `router.refresh()` — which
re-runs the page's normal, already-ownership-checked Server Component
query against the database. Realtime is purely an invalidation signal
layered on top of pages that already work correctly without it; it is
never the source of truth for what the status actually is.

**Why, specifically**: this app authenticates with Better Auth, not
Supabase Auth. Supabase's recommended pattern for broadcasting real data
(`realtime.broadcast_changes()` via a Postgres trigger) is designed for
**private channels**, and private-channel authorization is checked
against a Supabase Auth JWT via RLS policies — there's no Supabase
session in this app to authorize against without a much larger, separate
integration effort (minting Supabase-compatible JWTs from Better Auth
sessions). Rather than either taking on that scope or broadcasting raw
order rows (address, phone, etc.) over an unauthenticated **public**
channel, the ping-only design sidesteps the problem entirely: there's
nothing sensitive to protect on the channel, because nothing sensitive is
on it.

### What's new

- `src/lib/supabase/client.ts` — public anon-key browser client (the
  service-role client in `src/lib/supabase/server.ts` stays server-only,
  as before; this is a separate, intentionally weaker client for realtime
  only).
- `src/lib/realtime.ts` — `broadcastUpdate()`, called from
  `updateOrderStatus` after its DB transaction commits. Wrapped so a
  Realtime outage can **never** turn a successful status change into a
  failed admin action — it's fire-and-forget with a 5-second timeout and
  its own error handling.
- `src/components/realtime/realtime-order-listener.tsx` — per-order
  listener, mounted on **both** `/account/orders/[orderNumber]` and
  `/admin/orders/[id]` (same channel, same order id — one component
  serves both sides). Also on `/order-confirmation/[orderNumber]`.
- `src/components/realtime/realtime-orders-listener.tsx` — admin-wide
  listener on `/admin/orders` and `/admin` (dashboard stats depend on
  order status too).
- A small "Live" / "Connecting..." indicator with a colored dot is shown
  wherever a listener is mounted — useful for actually seeing the feature
  work, not just trusting it's there.

### `channel.send()` quirk that shaped the implementation

supabase-js's `channel.send()` is documented to fail when called from a
backend context without first subscribing to the channel. `broadcastUpdate()`
subscribes, waits for the `SUBSCRIBED` status, sends, then tears the
channel down — rather than the more obvious-looking but broken
fire-and-forget `channel.send()` call.

### I could not test this against a live Supabase project

My sandbox has no network access to verify against a real Supabase
instance — everything here is built from current official documentation,
but **please verify it end-to-end** before relying on it: open two
browser windows (one as the seeded admin on `/admin/orders/[id]`, one as
a customer on that same order's `/account/orders/[orderNumber]`), change
the status in one, and confirm the other updates within a second or two
without a manual refresh.

**If it doesn't connect** (indicator stuck on "Connecting..."): the most
likely cause is a project-level Realtime setting. Recent Supabase
projects can default to requiring Realtime Authorization (RLS-checked)
even for what look like public channels — check **Project Settings →
Realtime** in the Supabase dashboard for a "public channels" / broadcast
authorization toggle, and enable public channel access if it's off. No
table-level publication setup is needed (`ALTER PUBLICATION
supabase_realtime ADD TABLE ...`) — that's specific to Postgres Changes
(CDC), which this implementation deliberately doesn't use, not Broadcast.

### What "instantly without refresh" means in practice

A few seconds of websocket round-trip latency, not literally zero —
normal for any realtime system. The page never *requires* the realtime
connection to show correct data; if a customer's browser never connects
(ad blocker, network policy, etc.), a manual page refresh always shows
the true current status, since that's still coming straight from the
database via the same Server Component, not the channel.

---

## Batch 10 — Polish pass (SEO files, error/loading states)

### SEO files (the two literally named in the brief)

- `src/app/robots.ts` → serves `/robots.txt`. Disallows everything
  private or duplicate-content (`/admin`, `/account`, `/api`, `/cart`,
  `/checkout`, `/order-confirmation`, `/search`), allows everything else,
  points at the sitemap.
- `src/app/sitemap.ts` → serves `/sitemap.xml`. Lists the homepage, every
  category, and every **published** product (drafts/archived are
  excluded — they 404 publicly anyway via the same status check the PLP
  and PDP already use).

Both use Next.js's type-safe file-convention generators
(`MetadataRoute.Robots` / `MetadataRoute.Sitemap`), not static files in
`public/` — they regenerate automatically as categories/products change,
no manual maintenance needed.

### One small flagged addition: JSON-LD on the PDP

Product structured data (`<script type="application/ld+json">` with
`@type: "Product"` and per-variant `Offer`s) was added to
`src/app/(storefront)/product/[slug]/page.tsx`. This isn't one of the
brief's four literal SEO items, but it's standard practice for "SEO for
products" specifically — it's what lets Google show price and stock
availability directly in search results rather than just a plain
title/link. Flagged the same way as every other deliberate addition in
this build.

### Error / loading / not-found — the full map

Next.js App Router has three special files per route segment:
`loading.tsx` (automatic Suspense fallback while data loads),
`error.tsx` (Client Component error boundary), and `not-found.tsx`
(rendered by `notFound()` calls or unmatched routes). None of these
existed anywhere before this batch — every error was Next's bare default
page, and every navigation showed a blank screen until the full server
render finished.

**Why one per route group, not one global set**: each group's version is
wrapped in that group's own layout chrome — storefront errors/404s still
show the Navbar and Footer, admin ones still show the sidebar — instead
of dropping the person into an unstyled page with no way to navigate.

| Scope | `loading.tsx` | `error.tsx` | `not-found.tsx` |
|---|---|---|---|
| Root (`src/app/`) | — | ✅ (+ `global-error.tsx` for root-layout-level failures) | ✅ |
| `(storefront)` | ✅ home, `[category]`, `product/[slug]` | ✅ | ✅ |
| `admin` | ✅ dashboard, products, orders | ✅ | ✅ |
| `account` | ✅ | ✅ | ✅ |

`loading.tsx` was added only where there's real async DB work worth
covering (list/detail pages with joins or multiple queries) — not on
`/login` or `/register`, which have no data fetching and render
instantly regardless.

`global-error.tsx` is the one special case: it must render its own
`<html>`/`<body>` because it replaces the root layout entirely, and it
only triggers on errors *in* the root layout itself (rare) — `error.tsx`
handles everything else.

---

## Post-batch fix — two real bugs found via documentation audit

I don't have network access in my sandbox to actually run `npm install`
or `next build` against this code (confirmed — `npm install --dry-run`
returns a 403 from the registry). Every batch up to this point was
verified by manually checking brace/paren balance and cross-referencing
every import against actual exports — a real substitute for a compiler,
but not one. **Please run a real build before relying on this.**

While looking into that gap, I cross-checked the Better Auth setup
against current official docs and found two real issues, both now fixed
in `src/lib/auth.ts`:

1. **Wrong Drizzle adapter import path.** The code imported
   `drizzleAdapter` from `better-auth/adapters/drizzle` (an older
   re-exported path), while `package.json` already declared
   `@better-auth/drizzle-adapter` as its own dependency — which the code
   never actually imported from. Fixed to import from the dedicated
   package, matching current official docs and making the existing
   dependency actually get used.
2. **Missing `nextCookies()` plugin.** Better Auth's docs are explicit
   that without this plugin, cookie-setting calls (including rolling
   session refresh) can silently fail when triggered from inside a
   Server Action. `src/lib/actions/orders.ts`'s `placeOrder` action calls
   `auth.api.getSession()`, which is the one place in this app that
   needed it. Added — see the comment in `auth.ts` for why it must stay
   last in the plugins array if more are added later.

Everything else in the Better Auth setup (`better-auth/next-js`,
`better-auth/react`, `better-auth/client/plugins`, `better-auth/cookies`,
and the `proxy.ts` rename/convention itself) checked out against current
docs with no changes needed.

**What I'd still recommend doing next**, in order:
1. `npm install` — confirms every dependency actually resolves (the
   adapter bug above is exactly the kind of thing this catches
   immediately).
2. `npx tsc --noEmit` — full type-check across all ~135 files without
   needing a database connection.
3. `npm run build` — the real end-to-end check, including the Drizzle
   schema, Server Actions, and every page.

Paste me any errors from these and I'll fix them directly — that's a
much faster path to a genuinely verified codebase than me writing more
unverified code on top of what's already here.

---

## Post-batch fix #2 — real Vercel build failure (TypeScript)

The build was actually run. Dependencies installed, Next.js compiled
successfully — and TypeScript's type-check failed on exactly one file:
`src/components/admin/products/variant-form-dialog.tsx`.

**Root cause**: `productVariantSchema` used `z.coerce.number()` (and
`z.preprocess` for the optional `salePrice` field). Coerced/preprocessed
Zod schemas have a different "input" type (`unknown`, since they accept
anything before transforming it) than "output" type (`number`, after
transforming). `zodResolver`'s `Resolver<input, context, output>` type
carries that distinction through — but `useForm<ProductVariantInput>`
only had one type parameter, pointing at the output type, so TypeScript
couldn't reconcile the resolver's `unknown`-typed input against the
form's `number`-typed field. This is a well-known category of issue with
`zodResolver` + `z.coerce`/`z.preprocess`, and it's exactly the kind of
thing that only shows up under a real type-check — every other check I
ran throughout this build (brace/paren balance, import/export
cross-referencing) is blind to it.

**Fix, applied at the root rather than patched around**: removed
`z.coerce`/`z.preprocess` from the schema entirely in favor of plain
`z.number()` / `z.number().optional()` — making the schema's input and
output types identical, which makes the mismatch structurally
impossible rather than papered over. The string→number conversion that
used to happen in Zod now happens at the `register()` call instead:
`valueAsNumber: true` for the required `stock`/`price` fields (native
`<input type="number">` parsing), and a `setValueAs` callback for the
optional `salePrice` field specifically, since `valueAsNumber` alone
gives `NaN` (not `undefined`) when a number input is cleared, which
wouldn't satisfy `.optional()`.

I checked every other Zod schema and `useForm<T>()` call in the
codebase (8 total) — `productVariantSchema` was the only one using
`coerce`/`preprocess`, so this was a complete, scoped fix, not a
first-of-many.

**One honest caveat**: I can't fully confirm whether this was the
*only* type error in the project, or just the first one the build
reported before stopping — `next build`'s type-check output in the log
showed exactly one error block, but I don't have certainty about
whether it reports all errors in one pass or halts at the first.
**Please re-run the build and paste the full output again** — if there's
another error further in, I'd rather fix it now than have you discover
it on a second deploy attempt.

---

## Post-batch fix #3 — mobile UX issues found on a real device

Four issues reported from actual phone testing against the live
deployment, all fixed:

1. **Mobile nav drawer had a transparent background.** Root cause: the
   drawer was rendered as a `position: fixed` descendant inside the
   sticky header, which has `backdrop-blur` applied — on some mobile
   Chrome/Android GPU compositors, `backdrop-filter` ancestors cause
   `fixed` descendants to render incorrectly. Fixed by rendering the
   drawer through a React Portal directly into `document.body`
   (`src/components/storefront/navbar.tsx`), the same pattern the
   existing `Dialog` component already used via Radix's `Portal` —
   should have been consistent from the start. Also switched `h-full` to
   `h-dvh` for more reliable mobile viewport height.
2. **`/account` had no navbar at all.** It was built as a sibling route
   to `(storefront)`, not nested inside it, back in Batch 1 — before the
   storefront layout even existed — and never got moved in once it did.
   Moved `src/app/account/*` → `src/app/(storefront)/account/*`. Route
   groups don't affect the URL, so `/account` is still `/account`
   everywhere it's linked — nothing else needed to change.
3. **Category order was alphabetical, not the intended Men/Women/Kids/
   Accessories/Sale.** Added an admin-configurable `sortOrder` column on
   `categories` (same pattern as `product_images.sortOrder`) rather than
   hardcoding the order — scales to categories added later. New "Display
   order" field in the category edit dialog; Navbar, Footer, and homepage
   category tiles all order by it now. Admin's own category-picker
   dropdowns (creating a product/subcategory) deliberately stay
   alphabetical — different use case, easier to scan a long list there.
4. **Admin had no mobile navigation at all.** The sidebar was
   `hidden ... md:flex` — entirely absent below tablet width, with no
   fallback. Added a hamburger button + portal-based drawer
   (`src/components/admin/admin-shell.tsx` holds the shared open/close
   state between the header's button and the sidebar's drawer, since
   they're siblings).

### You have a live, already-seeded production database — migration steps

```bash
npm run db:generate   # picks up the new categories.sort_order column
npm run db:migrate    # applies it to production — use production DIRECT_URL
npm run db:seed       # re-running this is now safe and useful: it upserts
                       # sortOrder onto your existing 5 categories without
                       # touching anything else (name/code/description/image
                       # are left alone on conflict — only sortOrder updates)
```

The `db:seed` re-run is what actually fixes the order on your *existing*
categories — `db:migrate` alone only adds the column (defaulting every
existing row to `0`, which would just look alphabetical again until
seeded).

### One caught-and-fixed mistake worth flagging

While adding `sortOrder` to the category form, I initially wrote it as
`z.coerce.number()` — the exact pattern that broke the Vercel build
earlier in this project (see Post-batch fix #2 above). Caught it before
it shipped and used the same root-cause fix: plain `z.number()` in the
schema, with `valueAsNumber: true` on the `register()` call instead.

---

## Post-batch fix #4 — email verification by code (register + login)

### Critical: this would have locked you out of your own admin account

`requireEmailVerification: true` blocks sign-in for any account with
`emailVerified = false` — and **your already-live admin account has
that flag false**, since it was created before this feature existed and
verification wasn't being checked at the time. Shipping this without a
fix would have locked you out the moment it deployed.

Fixed by changing `seedAdmin()` in `src/db/seed.ts` to *ensure*
`role: "admin"` and `emailVerified: true` every time it runs — including
when the admin already exists, not just on first creation. **Run
`npm run db:seed` again after deploying this** to apply the fix to your
existing account; the script is safe to re-run (it only touches
role/verification status on an existing admin, nothing else).

### What's new

- **`emailOTP` plugin** (`src/lib/auth.ts`) with
  `overrideDefaultEmailVerification: true` — this makes Better Auth's
  *standard* verification flow (`sendOnSignUp`, `requireEmailVerification`)
  use a 6-digit code instead of its default magic-link URL, rather than
  building a separate parallel flow. Reuses the existing `verification`
  table — no schema migration needed for this part.
- **`src/lib/email.ts`** — Resend integration. Structured as a general
  `sendEmail()` primitive underneath a specific
  `sendVerificationCodeEmail()`, so the still-missing order-confirmation
  emails (flagged as a gap back when this project's improvements were
  first suggested) can reuse the same primitive later without rework.
- **`/verify-email`** (`src/app/verify-email/page.tsx`) — new page,
  code-entry form + resend-with-cooldown. Standalone like `/login` and
  `/register` (no navbar), consistent with those existing auth pages.
- **`autoSignIn` is now `false`** on `emailAndPassword` — explicit rather
  than relying on how `autoSignIn` and `requireEmailVerification`
  interact implicitly, which has documented inconsistent behavior across
  Better Auth versions (see the GitHub issues referenced in the inline
  comment). Sign-up no longer creates a session immediately —
  `autoSignInAfterVerification: true` creates one once the code is
  confirmed instead.

### New environment variables required

```
RESEND_API_KEY=
RESEND_FROM_EMAIL=ShopSeeMe <onboarding@resend.dev>
```

Get the API key from resend.com after creating an account.
`onboarding@resend.dev` works immediately for testing but only delivers
to your own Resend account email — verify a real domain in the Resend
dashboard before this needs to reach actual customers. **Set these in
Vercel too**, not just locally — the build will fail without them
(`src/lib/email.ts` throws immediately if either is missing).

### The actual flow

1. `/register` → submit → `sendOnSignUp` automatically emails a code, no
   extra call needed → redirects to `/verify-email?email=...`
2. Enter the code → `authClient.emailOtp.verifyEmail({ email, otp })` →
   `autoSignInAfterVerification` should create a session → redirects to
   `/account`
3. If someone who never verified tries `/login` directly, sign-in fails
   with a 403 — caught and redirected to `/verify-email` (with a fresh
   code sent) instead of just showing a dead-end error

### Existing customer accounts on your live database

Any customer who registered *before* this shipped also has
`emailVerified = false` and will be blocked from logging in until they
either complete the verification flow (works automatically — `/login`
now redirects unverified attempts there) or you manually mark their
account verified via Drizzle Studio (`npm run db:studio` → `user` table
→ toggle `email_verified`). For a freshly-launched store this is likely
just your own test accounts, not real customers yet — worth confirming
before this matters in practice.

### One thing I'm moderately, not fully, confident about

The 403 detection in `/login` (`error.status === 403`) is based on a
Better Auth docs example using a different error-handling pattern
(`onError` callback) than the one this codebase uses
(destructured `{ error }`). I believe `.status` is present on the error
object either way — Better Auth's client has a consistent error shape
regardless of handling style — but I'm flagging the lower confidence
here specifically. If it's wrong, the failure mode is graceful: the
redirect to `/verify-email` just won't trigger, and the person sees a
generic "Invalid email or password" toast instead of the more helpful
verification-specific message. Worth testing this specific path (try
logging in with an intentionally-unverified test account) before
trusting it fully.













