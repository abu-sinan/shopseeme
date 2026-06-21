"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { otpSchema, type OtpInput } from "@/lib/validations/auth";
import { authClient } from "@/lib/auth-client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const RESEND_COOLDOWN_SECONDS = 30;

function VerifyEmailForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const email = searchParams.get("email") ?? "";

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<OtpInput>({ resolver: zodResolver(otpSchema) });

  async function onSubmit(data: OtpInput) {
    if (!email) {
      toast.error("Missing email — please register again.");
      return;
    }

    setIsSubmitting(true);
    const { error } = await authClient.emailOtp.verifyEmail({ email, otp: data.code });
    setIsSubmitting(false);

    if (error) {
      toast.error(error.message ?? "That code didn't work — please try again.");
      return;
    }

    toast.success("Email verified!");
    // autoSignInAfterVerification is enabled (src/lib/auth.ts), so this
    // should already have a session — but that interaction has had
    // documented inconsistency across Better Auth versions, so this
    // degrades gracefully either way: if a session exists, /account's
    // layout lets them through; if not, it redirects to /login, where
    // they can sign in normally with their now-verified account.
    router.push("/account");
    router.refresh();
  }

  async function handleResend() {
    if (!email || resendCooldown > 0) return;

    const { error } = await authClient.emailOtp.sendVerificationOtp({
      email,
      type: "email-verification",
    });

    if (error) {
      toast.error(error.message ?? "Couldn't resend the code.");
      return;
    }

    toast.success("New code sent");
    setResendCooldown(RESEND_COOLDOWN_SECONDS);
    const interval = setInterval(() => {
      setResendCooldown((s) => {
        if (s <= 1) {
          clearInterval(interval);
          return 0;
        }
        return s - 1;
      });
    }, 1000);
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-neutral-50 px-4">
      <div className="w-full max-w-sm rounded-lg border border-neutral-200 bg-white p-8">
        <h1 className="text-xl font-semibold text-neutral-900">Verify your email</h1>
        <p className="mt-1 text-sm text-neutral-500">
          {email
            ? `Enter the 6-digit code we sent to ${email}.`
            : "Enter the 6-digit code we sent you."}
        </p>

        <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4">
          <div className="space-y-2">
            <Label htmlFor="code">Verification code</Label>
            <Input
              id="code"
              inputMode="numeric"
              maxLength={6}
              placeholder="123456"
              autoFocus
              className="text-center text-lg tracking-[0.5em]"
              {...register("code")}
            />
            {errors.code && <p className="text-sm text-red-600">{errors.code.message}</p>}
          </div>

          <Button type="submit" className="w-full" disabled={isSubmitting}>
            {isSubmitting ? "Verifying..." : "Verify email"}
          </Button>
        </form>

        <button
          type="button"
          onClick={handleResend}
          disabled={resendCooldown > 0}
          className="mt-4 w-full text-center text-sm font-medium text-neutral-600 hover:text-neutral-900 disabled:cursor-not-allowed disabled:text-neutral-300"
        >
          {resendCooldown > 0 ? `Resend code in ${resendCooldown}s` : "Resend code"}
        </button>

        <p className="mt-6 text-center text-sm text-neutral-500">
          Wrong email?{" "}
          <Link href="/register" className="font-medium text-neutral-900 hover:underline">
            Start over
          </Link>
        </p>
      </div>
    </div>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense>
      <VerifyEmailForm />
    </Suspense>
  );
}
