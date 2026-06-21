"use server";

import { z } from "zod";
import { db } from "@/db";
import { newsletterSubscribers } from "@/db/schema/newsletter";

const emailSchema = z.string().email("Enter a valid email address");

export type NewsletterResult = { success: true } | { success: false; error: string };

export async function subscribeNewsletter(input: unknown): Promise<NewsletterResult> {
  const parsed = emailSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? "Invalid email" };
  }

  try {
    await db.insert(newsletterSubscribers).values({ email: parsed.data.toLowerCase() });
  } catch (err) {
    const code = (err as { code?: string }).code;
    if (code === "23505") {
      // Already subscribed — treat as success rather than surfacing an
      // error, since from the visitor's perspective the outcome they
      // wanted (being on the list) is already true.
      return { success: true };
    }
    console.error("subscribeNewsletter failed:", err);
    return { success: false, error: "Something went wrong. Please try again." };
  }

  return { success: true };
}
