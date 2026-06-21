# Deployment — Vercel

This assumes you've already followed SETUP.md locally at least once
(Supabase project created, `product-images` bucket created, schema
migrated, app runs with `npm run dev`). Deploying is mostly about
repeating a few of those steps against production values instead of
local ones.

## 1. Push to GitHub

Vercel deploys from a Git repository. Push this project to GitHub (or
GitLab/Bitbucket) if you haven't already.

## 2. Import into Vercel

1. [vercel.com/new](https://vercel.com/new) → import the repository.
2. Framework preset: **Next.js** (auto-detected — no changes needed).
3. Root directory, build command, output directory: leave on the
   defaults. Nothing in this project needs a custom build command.

Don't click **Deploy** yet — set environment variables first, or the
first build will fail on missing `DATABASE_URL` etc.

## 3. Environment variables

In the Vercel project → **Settings → Environment Variables**, add every
variable from `.env.example`, set for **Production** (and Preview, if
you use preview deployments) — but with **production values, not your
local ones**:

| Variable | Production value |
|---|---|
| `DATABASE_URL` | Your Supabase project's pooled connection string (port 6543) |
| `DIRECT_URL` | Your Supabase project's direct connection string (port 5432) |
| `NEXT_PUBLIC_SUPABASE_URL` | Same Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Same Supabase anon key |
| `SUPABASE_SERVICE_ROLE_KEY` | Same Supabase service-role key |
| `BETTER_AUTH_SECRET` | **Generate a new one** — don't reuse your local dev secret (`openssl rand -base64 32`) |
| `BETTER_AUTH_URL` | Your real production URL, e.g. `https://shopseeme.com` |
| `NEXT_PUBLIC_APP_URL` | Same production URL |

Two of these matter more than they look:

- **`BETTER_AUTH_URL` / `NEXT_PUBLIC_APP_URL` must be the real domain**,
  not `localhost`. This affects Better Auth's `trustedOrigins` (Batch 1) —
  wrong value here can manifest as sign-in/sign-up silently failing — and
  it's what `metadataBase` uses to build absolute Open Graph URLs
  (Batch 4/10). If you don't have a custom domain yet, use the
  `*.vercel.app` URL Vercel assigns you and update this later once you
  do.
- **`BETTER_AUTH_SECRET` should be unique to production.** If it leaks
  or is shared with a less-trusted environment, anyone with it can forge
  session tokens.

## 4. Run database migrations against production

**Do this manually, before deploying code that depends on a new schema
— don't wire migrations into the Vercel build step.** Auto-migrating on
every build means every preview deployment (one per pull request, by
default) could run a migration against whatever `DIRECT_URL` is
configured, including production if you're not careful with environment
scoping. A deliberate, manual step is safer for a project this size:

```bash
# From your local machine, pointed at PRODUCTION DIRECT_URL:
DIRECT_URL="<production-direct-url>" npm run db:migrate
```

If you're on a team and want this automated later, the standard
alternative is a dedicated CI step (GitHub Actions) that runs
`db:migrate` only on merges to `main`, using a production-scoped secret
— not part of the Vercel build itself.

## 5. Seed production — but not with the documented defaults

`npm run db:seed` creates the default categories/subcategories and one
admin account. Locally, SETUP.md's defaults (`[email protected]` /
`ChangeMe123!`) are fine for a throwaway dev database. **For production,
set real values first:**

```bash
SEED_ADMIN_EMAIL="[email protected]" \
SEED_ADMIN_PASSWORD="<a real, unique password>" \
DATABASE_URL="<production-pooled-url>" \
DIRECT_URL="<production-direct-url>" \
npm run db:seed
```

Shipping a production database with the publicly-documented default
admin password would be a real security mistake, not a hypothetical one
— that password is sitting in this very repo's SETUP.md.

## 6. Supabase Storage bucket

If you haven't already (Batch 3's setup step): Supabase dashboard →
Storage → create a bucket named `product-images`, **public**. This is a
Supabase project setting, not something Vercel deployment touches — if
you already did this while developing locally against the same Supabase
project, there's nothing further to do here.

## 7. Deploy

Back in Vercel, click **Deploy**. First build takes a few minutes
(Next.js 16 + the full dependency tree).

## 8. Custom domain (optional)

Vercel project → **Settings → Domains** → add your domain → follow
Vercel's DNS instructions (A or CNAME record, depending on whether it's
an apex domain or subdomain). Once it's live, **update
`BETTER_AUTH_URL` and `NEXT_PUBLIC_APP_URL`** to the final domain and
redeploy — these were likely set to a placeholder or the `*.vercel.app`
URL in step 3.

## 9. Post-deploy verification checklist

Don't just trust that a successful build means a working app — walk
through this:

- [ ] Homepage loads at the production URL
- [ ] `/robots.txt` and `/sitemap.xml` render, and reference the real
      domain (not localhost)
- [ ] Sign in as the seeded admin (the **real** credentials from step 5,
      not the documented defaults) → `/admin` loads
- [ ] Create a test category/product, **upload an image** — this is the
      single most likely thing to break in production if any Supabase
      env var or the bucket setup is wrong, since it's the one feature
      that depends on all of `SUPABASE_SERVICE_ROLE_KEY`,
      `NEXT_PUBLIC_SUPABASE_URL`, and the bucket existing and being public
- [ ] Register a real customer account, add a product to cart, complete
      checkout — confirms the full DB write path (atomic stock
      decrement, order creation) works against production
- [ ] **Test realtime order tracking for the first time** — open the
      admin order detail page and a customer's order page in two
      windows, change status in one, confirm the other updates within a
      few seconds. This could not be tested in development (no network
      access in the environment this was built in) — production is
      genuinely the first real test of this feature. See SETUP.md's
      Batch 9 section for what to check if it doesn't connect.
- [ ] Paste a product URL into a social media link previewer (e.g.
      Twitter/X's card validator, or just share it in a Slack/Discord
      that unfurls links) to confirm Open Graph tags render correctly —
      this only works once `metadataBase` is pointed at the real domain

## Ongoing: shipping schema changes after the first deploy

Every future change to `src/db/schema/*` follows the same two-step
pattern as the first deploy, in order:

1. `npm run db:generate` locally, commit the generated migration file,
   then run `npm run db:migrate` against production `DIRECT_URL` —
   **before** merging/deploying the code that depends on the new column.
2. Deploy the code.

Running them in this order avoids a window where deployed code expects
a column that doesn't exist in the database yet.

## What doesn't transfer automatically from local development

- Your local `.env` file — Vercel only sees what you explicitly set in
  its dashboard.
- Local database content — production starts from whatever you migrate
  and seed into the production Supabase project, which is a completely
  separate database from whatever you've been testing against locally
  (even if both happen to be Supabase projects).
- SSLCommerz — out of scope for this deployment guide entirely. The
  brief is explicit that COD is the MVP payment method and SSLCommerz is
  future work; when that's added, it'll need its own environment
  variables and likely a webhook endpoint, neither of which exist yet.
