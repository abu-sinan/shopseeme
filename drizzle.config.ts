import { defineConfig } from "drizzle-kit";

if (!process.env.DIRECT_URL) {
  throw new Error(
    "DIRECT_URL is not set. Add it to your .env file (drizzle-kit needs the " +
      "direct, non-pooled Supabase connection string on port 5432)."
  );
}

export default defineConfig({
  schema: "./src/db/schema/index.ts",
  out: "./src/db/migrations",
  dialect: "postgresql",
  dbCredentials: {
    url: process.env.DIRECT_URL,
  },
  strict: true,
  verbose: true,
});
