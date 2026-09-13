import React from "react";
import { AuthLayout, RegisterForm } from "@repo/ui/auth";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Create Account — CloudHost Platform",
  description: "Create an account to manage your hosting services, billing, and support.",
};

export default function RegisterPage() {
  return (
    <AuthLayout homeHref="/" badge="Provisioning & Billing">
      <RegisterForm
        loginHref="/login"
        termsHref="/terms"
        privacyHref="/privacy"
      />
    </AuthLayout>
  );
}
