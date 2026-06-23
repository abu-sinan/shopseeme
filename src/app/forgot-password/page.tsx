"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { forgotPasswordSchema, type ForgotPasswordInput } from "@/lib/validations/auth";
import { authClient } from "@/lib/auth-client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export default function ForgotPasswordPage() {
  const router = useRouter();
  const [isSubmitting, setIsSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ForgotPasswordInput>({ resolver: zodResolver(forgotPasswordSchema) });

  async function onSubmit(data: ForgotPasswordInput) {
    setIsSubmitting(true);
    const { error } = await authClient.emailOtp.sendVerificationOtp({
      email: data.email,
      type: "forget-password",
    });
    setIsSubmitting(false);

    // Always proceed regardless of error — confirming or denying whether
    // an email exists in the system is an account-enumeration risk, so
    // the UI behaves identically either way.
    if (error) {
      console.error("sendVerificationOtp (forget-password) failed:", error);
    }

    toast.success("If that email has an account, a code is on its way.");
    router.push(`/reset-password?email=${encodeURIComponent(data.email)}`);
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-neutral-50 px-4">
      <div className="w-full max-w-sm rounded-lg border border-neutral-200 bg-white p-8">
        <h1 className="text-xl font-semibold text-neutral-900">Forgot password</h1>
        <p className="mt-1 text-sm text-neutral-500">
          We&apos;ll email you a code to reset it.
        </p>

        <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4">
          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <Input id="email" type="email" {...register("email")} />
            {errors.email && <p className="text-sm text-red-600">{errors.email.message}</p>}
          </div>

          <Button type="submit" className="w-full" disabled={isSubmitting}>
            {isSubmitting ? "Sending..." : "Send reset code"}
          </Button>
        </form>

        <p className="mt-6 text-center text-sm text-neutral-500">
          <Link href="/login" className="font-medium text-neutral-900 hover:underline">
            Back to sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
