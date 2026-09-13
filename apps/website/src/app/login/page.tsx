import React from "react";
import { AuthLayout, LoginForm } from "@repo/ui/auth";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Sign in — CloudHost Platform",
  description: "Sign in to access your hosting services, servers, and billing dashboard.",
};

export default function LoginPage() {
  return (
    <AuthLayout homeHref="/" badge="Customer Portal">
      <LoginForm
        registerHref="/register"
        forgotPasswordHref="/forgot-password"
      />
    </AuthLayout>
  );
}
