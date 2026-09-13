"use client";

import React, { useState } from "react";
import Link from "next/link";
import { AuthLayout, FormField, FormError, MailIcon, ArrowRightIcon, ArrowLeftIcon, CheckCircle2Icon } from "@repo/ui/auth";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setError("Please provide a valid email address.");
      return;
    }
    setError(null);
    setSubmitted(true);
  };

  return (
    <AuthLayout homeHref="/" badge="Account Recovery">
      <div className="w-full max-w-sm mx-auto">
        <div className="mb-8 text-left">
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#323D41]">
            Reset password
          </h2>
          <p className="mt-2 text-sm text-gray-500 leading-relaxed">
            Enter the email address associated with your CloudHost account and we will send you a reset link.
          </p>
        </div>

        <FormError message={error} onDismiss={() => setError(null)} />

        {submitted ? (
          <div className="p-6 rounded-xl bg-emerald-50 border border-emerald-200/80 text-center space-y-4">
            <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
              <CheckCircle2Icon size={24} />
            </div>
            <h3 className="text-base font-bold text-[#323D41]">Instructions Sent</h3>
            <p className="text-xs text-gray-600 leading-relaxed">
              If an account matches <span className="font-semibold">{email}</span>, password reset instructions have been dispatched.
            </p>
            <div className="pt-2">
              <Link
                href="/login"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#F57E20] hover:text-[#E06C12]"
              >
                <ArrowLeftIcon size={14} />
                <span>Return to Sign In</span>
              </Link>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            <FormField
              id="reset-email"
              label="Email address"
              type="email"
              placeholder="you@example.com"
              required
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (error) setError(null);
              }}
              icon={<MailIcon size={18} />}
            />

            <button
              type="submit"
              className="
                w-full h-11 mt-2 px-4 rounded-lg font-medium text-sm text-white
                bg-[#F57E20] hover:bg-[#E06C12] active:scale-[0.985] shadow-xs
                transition-all duration-150 flex items-center justify-center gap-2
              "
            >
              <span>Send recovery link</span>
              <ArrowRightIcon size={16} />
            </button>

            <div className="pt-4 text-center">
              <Link
                href="/login"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-gray-500 hover:text-[#323D41] transition-colors"
              >
                <ArrowLeftIcon size={14} />
                <span>Back to sign in</span>
              </Link>
            </div>
          </form>
        )}
      </div>
    </AuthLayout>
  );
}
