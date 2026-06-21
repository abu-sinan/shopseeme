import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL is not set. Add it to your .env file.");
}

// `prepare: false` is required for Supabase's transaction-mode pooler
// (port 6543) — it doesn't support prepared statements, and Vercel's
// serverless functions should always go through the pooler rather than a
// direct connection.
const client = postgres(process.env.DATABASE_URL, { prepare: false });

export const db = drizzle({ client, schema });

export type Database = typeof db;
