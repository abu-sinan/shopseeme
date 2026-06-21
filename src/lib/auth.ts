import { betterAuth } from "better-auth";
import { nextCookies } from "better-auth/next-js";
import { drizzleAdapter } from "@better-auth/drizzle-adapter";
import { db } from "@/db";
import * as schema from "@/db/schema";

export const auth = betterAuth({
  database: drizzleAdapter(db, {
    provider: "pg",
    schema,
  }),

  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
  },

  session: {
    expiresIn: 60 * 60 * 24 * 30, // 30 days
    updateAge: 60 * 60 * 24, // refresh the cookie once a day of activity
  },

  user: {
    additionalFields: {
      // Security-critical: `input: false` means this can never be set by a
      // client-supplied sign-up/update payload. Admin accounts only exist
      // via db/seed.ts or a direct promotion (see SETUP.md) — there is no
      // "admin" option on the public registration form.
      role: {
        type: "string",
        required: false,
        defaultValue: "customer",
        input: false,
      },
      phone: {
        type: "string",
        required: false,
        input: true,
      },
    },
  },

  trustedOrigins: [process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000"],

  // Required for Better Auth's cookie-setting (including rolling session
  // refresh, per `session.updateAge` above) to work when triggered from
  // inside a Server Action — without it, those calls can silently fail to
  // persist a Set-Cookie. src/lib/actions/orders.ts calls
  // auth.api.getSession() from within a Server Action, which is the one
  // place in this app that needs this. Must stay LAST in this array if
  // more plugins are added later (Better Auth's own requirement).
  plugins: [nextCookies()],
});

export type Session = typeof auth.$Infer.Session;
