"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { subscribeNewsletter } from "@/lib/actions/newsletter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function NewsletterForm() {
  const [email, setEmail] = useState("");
  const [isPending, startTransition] = useTransition();

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const result = await subscribeNewsletter(email);
      if (result.success) {
        toast.success("You're on the list!");
        setEmail("");
      } else {
        toast.error(result.error);
      }
    });
  }

  return (
    <section className="bg-neutral-900">
      <div className="mx-auto max-w-7xl px-4 py-16 text-center sm:px-6 lg:px-8">
        <h2 className="text-2xl font-semibold tracking-tight text-white">Stay in the loop</h2>
        <p className="mx-auto mt-2 max-w-md text-sm text-neutral-400">
          New arrivals and sales, straight to your inbox. No spam.
        </p>
        <form
          onSubmit={handleSubmit}
          className="mx-auto mt-6 flex max-w-md flex-col gap-3 sm:flex-row"
        >
          <Input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Enter your email"
            className="border-neutral-700 bg-neutral-800 text-white placeholder:text-neutral-500"
          />
          <Button type="submit" disabled={isPending} className="bg-white text-neutral-900 hover:bg-neutral-100">
            {isPending ? "Subscribing..." : "Subscribe"}
          </Button>
        </form>
      </div>
    </section>
  );
}
