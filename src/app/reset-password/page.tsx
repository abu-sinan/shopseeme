"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import {
  otpSchema,
  type OtpInput,
  newPasswordSchema,
  type NewPasswordInput,
} from "@/lib/validations/auth";
import { authClient } from "@/lib/auth-client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

function ResetPasswordForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const email = searchParams.get("email") ?? "";

  const [stage, setStage] = useState<"code" | "password">("code");
  const [verifiedOtp, setVerifiedOtp] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const codeForm = useForm<OtpInput>({ resolver: zodResolver(otpSchema) });
  const passwordForm = useForm<NewPasswordInput>({ resolver: zodResolver(newPasswordSchema) });

  async function onSubmitCode(data: OtpInput) {
    if (!email) {
      toast.error("Missing email — please start over.");
      return;
    }
    setIsSubmitting(true);
    const { error } = await authClient.emailOtp.checkVerificationOtp({
      email,
      type: "forget-password",
      otp: data.code,
    });
    setIsSubmitting(false);

    if (error) {
      toast.error(error.message ?? "That code didn't work — please try again.");
      return;
    }

    setVerifiedOtp(data.code);
    setStage("password");
  }

  async function onSubmitPassword(data: NewPasswordInput) {
    setIsSubmitting(true);
    const { error } = await authClient.emailOtp.resetPassword({
      email,
      otp: verifiedOtp,
      password: data.password,
    });
    setIsSubmitting(false);

    if (error) {
      toast.error(error.message ?? "Couldn't reset your password — please try again.");
      return;
    }

    toast.success("Password updated — please sign in.");
    router.push("/login");
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-neutral-50 px-4">
      <div className="w-full max-w-sm rounded-lg border border-neutral-200 bg-white p-8">
        {stage === "code" ? (
          <>
            <h1 className="text-xl font-semibold text-neutral-900">Enter your code</h1>
            <p className="mt-1 text-sm text-neutral-500">
              {email ? `We sent a code to ${email}.` : "Enter the code we sent you."}
            </p>

            <form onSubmit={codeForm.handleSubmit(onSubmitCode)} className="mt-6 space-y-4">
              <div className="space-y-2">
                <Label htmlFor="code">Verification code</Label>
                <Input
                  id="code"
                  inputMode="numeric"
                  maxLength={6}
                  placeholder="123456"
                  autoFocus
                  className="text-center text-lg tracking-[0.5em]"
                  {...codeForm.register("code")}
                />
                {codeForm.formState.errors.code && (
                  <p className="text-sm text-red-600">
                    {codeForm.formState.errors.code.message}
                  </p>
                )}
              </div>
              <Button type="submit" className="w-full" disabled={isSubmitting}>
                {isSubmitting ? "Checking..." : "Continue"}
              </Button>
            </form>
          </>
        ) : (
          <>
            <h1 className="text-xl font-semibold text-neutral-900">Set a new password</h1>
            <p className="mt-1 text-sm text-neutral-500">Choose a new password for your account.</p>

            <form
              onSubmit={passwordForm.handleSubmit(onSubmitPassword)}
              className="mt-6 space-y-4"
            >
              <div className="space-y-2">
                <Label htmlFor="password">New password</Label>
                <Input id="password" type="password" {...passwordForm.register("password")} />
                {passwordForm.formState.errors.password && (
                  <p className="text-sm text-red-600">
                    {passwordForm.formState.errors.password.message}
                  </p>
                )}
              </div>
              <div className="space-y-2">
                <Label htmlFor="confirmPassword">Confirm password</Label>
                <Input
                  id="confirmPassword"
                  type="password"
                  {...passwordForm.register("confirmPassword")}
                />
                {passwordForm.formState.errors.confirmPassword && (
                  <p className="text-sm text-red-600">
                    {passwordForm.formState.errors.confirmPassword.message}
                  </p>
                )}
              </div>
              <Button type="submit" className="w-full" disabled={isSubmitting}>
                {isSubmitting ? "Saving..." : "Reset password"}
              </Button>
            </form>
          </>
        )}

        <p className="mt-6 text-center text-sm text-neutral-500">
          <Link href="/login" className="font-medium text-neutral-900 hover:underline">
            Back to sign in
          </Link>
        </p>
      </div>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense>
      <ResetPasswordForm />
    </Suspense>
  );
}
